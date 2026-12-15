import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import http from 'http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { initSocketServer } from '../src/sockets/socketServer.js';
import { getWeatherForecast } from '../src/services/weatherService.js';
import { Event } from '../src/models/Event.js';

let mongoServer: MongoMemoryServer;
const app = createApp();

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

afterAll(async () => {
  await disconnectDB();
  await mongoServer.stop();
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
  vi.restoreAllMocks();
});

describe('Security, Authorization, Socket.IO & Workspace Endpoints', () => {
  it('rejects expired, tampered, and invalid-algorithm JWTs', async () => {
    const expiredToken = jwt.sign(
      {
        userId: new mongoose.Types.ObjectId().toString(),
        role: 'organizer',
        email: 'x@example.com',
      },
      env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);

    const badSigToken = jwt.sign(
      { userId: new mongoose.Types.ObjectId().toString(), role: 'admin', email: 'x@example.com' },
      'wrong-secret-key-123456789'
    );
    const badRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${badSigToken}`);
    expect(badRes.status).toBe(401);

    const malformedRes = await request(app)
      .get('/api/events')
      .set('Authorization', 'Bearer not.a.jwt');
    expect(malformedRes.status).toBe(401);
  });

  it('blocks NoSQL operator injection and validates malformed ObjectId parameters with HTTP 400', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Sec Tester',
      email: 'sec@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token;

    // NoSQL operator injection on login
    const nosqlLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: { $gt: '' } });
    expect(nosqlLogin.status).toBe(400);

    // Invalid query status[$ne]=draft rejected cleanly with 400 by strict Zod query validation
    const badQuery = await request(app)
      .get('/api/events?status[$ne]=draft')
      .set('Authorization', `Bearer ${token}`);
    expect(badQuery.status).toBe(400);

    // Prototype pollution keys stripped safely
    const protoReg = await request(app)
      .post('/api/auth/register')
      .set('Content-Type', 'application/json')
      .send(
        '{"name":"Proto Tester","email":"proto@example.com","password":"Password123!","__proto__":{"polluted":true}}'
      );
    expect(protoReg.status).toBe(201);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    // End time before start time rejected
    const badTimeEv = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Bad Time Event',
        category: 'Conference',
        description: 'Testing end time must be after start time.',
        date: '2026-12-26',
        startTime: '18:00',
        endTime: '09:00',
        durationHours: 4,
        location: 'Mumbai',
        guestCount: 50,
        budget: 50000,
      });
    expect(badTimeEv.status).toBe(400);

    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Security Audit Event',
        category: 'Conference',
        description: 'Validating ObjectId parameters and workspace endpoints.',
        date: '2026-12-26',
        startTime: '09:00',
        endTime: '18:00',
        durationHours: 9,
        location: 'Mumbai',
        guestCount: 100,
        budget: 100000,
        currency: 'INR',
      });
    const eventId = evRes.body.event._id;

    // Malformed ObjectId on event & sub-resources returns 400 (not 500)
    expect(
      (await request(app).get('/api/events/not-an-id').set('Authorization', `Bearer ${token}`))
        .status
    ).toBe(400);
    expect(
      (
        await request(app)
          .patch(`/api/events/${eventId}/tasks/bad-id`)
          .set('Authorization', `Bearer ${token}`)
          .send({ status: 'completed' })
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .patch(`/api/events/${eventId}/vendors/bad-id`)
          .set('Authorization', `Bearer ${token}`)
          .send({ selected: true })
      ).status
    ).toBe(400);
    expect(
      (
        await request(app)
          .patch(`/api/events/${eventId}/risks/bad-id`)
          .set('Authorization', `Bearer ${token}`)
          .send({ status: 'mitigated' })
      ).status
    ).toBe(400);
  });

  it('exercises full workspace endpoints (tasks, schedule, budget optimize, expenses, vendors, reports, post-event, dashboard)', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Workspace Tester',
      email: 'work@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token;

    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Full Ops Event',
        category: 'Corporate event',
        description: 'Testing every workspace module end-to-end.',
        date: '2026-12-27',
        startTime: '09:00',
        endTime: '17:00',
        durationHours: 8,
        location: 'Bengaluru',
        guestCount: 120,
        budget: 100000,
        currency: 'INR',
      });
    const eventId = evRes.body.event._id;

    // Tasks CRUD
    const taskCreate = await request(app)
      .post(`/api/events/${eventId}/tasks`)
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Book AV Team', priority: 'high', assignedRole: 'AV Lead' });
    expect(taskCreate.status).toBe(201);

    const taskPatch = await request(app)
      .patch(`/api/events/${eventId}/tasks/${taskCreate.body.task._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'completed' });
    expect(taskPatch.status).toBe(200);
    expect(taskPatch.body.task.status).toBe('completed');

    // Schedule update + validate
    const schPatch = await request(app)
      .patch(`/api/events/${eventId}/schedule`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        activities: [
          {
            id: 'A1',
            title: 'Keynote',
            date: '2026-12-27',
            startTime: '10:00',
            endTime: '11:00',
            durationMinutes: 60,
            assignedRole: 'Host',
            priority: 'high',
            dependencies: [],
            exclusiveResources: ['Main Stage'],
            isPreparation: false,
          },
        ],
      });
    expect(schPatch.status).toBe(200);
    expect(schPatch.body.schedule.isValid).toBe(true);

    const schVal = await request(app)
      .post(`/api/events/${eventId}/schedule/validate`)
      .set('Authorization', `Bearer ${token}`);
    expect(schVal.status).toBe(200);
    expect(schVal.body.isValid).toBe(true);

    // Budget update + expense + optimize propose/approve
    const budPatch = await request(app)
      .patch(`/api/events/${eventId}/budget`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        categories: [
          {
            category: 'Venue',
            allocated: 60000,
            estimated: 60000,
            priceSource: 'user_provided',
            flexible: false,
          },
          {
            category: 'Catering',
            allocated: 30000,
            estimated: 30000,
            priceSource: 'user_provided',
            flexible: true,
          },
          {
            category: 'Emergency reserve',
            allocated: 10000,
            estimated: 10000,
            priceSource: 'user_provided',
            flexible: false,
          },
        ],
      });
    expect(budPatch.status).toBe(200);

    const expRes = await request(app)
      .post(`/api/events/${eventId}/expenses`)
      .set('Authorization', `Bearer ${token}`)
      .send({ category: 'Venue', title: 'Hall Deposit', amount: 25000 });
    expect(expRes.status).toBe(201);
    expect(expRes.body.budget.actualExpenses).toBe(25000);

    const optPropose = await request(app)
      .post(`/api/events/${eventId}/budget/optimize`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'propose', targetTotalBudget: 85000 });
    expect(optPropose.status).toBe(200);
    expect(optPropose.body.requiresApproval).toBe(true);

    const optApprove = await request(app)
      .post(`/api/events/${eventId}/budget/optimize`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'approve' });
    expect(optApprove.status).toBe(200);
    expect(optApprove.body.budget.allocatedBudget).toBeLessThanOrEqual(85000);

    // Vendors CRUD
    const venCreate = await request(app)
      .post(`/api/events/${eventId}/vendors`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Apex Catering',
        category: 'Catering',
        quotedPrice: 28000,
        availability: 'available',
      });
    expect(venCreate.status).toBe(201);

    const venDel = await request(app)
      .delete(`/api/events/${eventId}/vendors/${venCreate.body.vendor._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(venDel.status).toBe(200);

    // Reports, Post-Event & Dashboard
    const repRes = await request(app)
      .get(`/api/events/${eventId}/reports`)
      .set('Authorization', `Bearer ${token}`);
    expect(repRes.status).toBe(200);

    const postEvRes = await request(app)
      .post(`/api/events/${eventId}/post-event`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        actualAttendance: 115,
        actualExpenses: 80000,
        completedTasksCount: 1,
        delaysNotes: '10m AV delay',
        overallRating: 5,
      });
    expect(postEvRes.status).toBe(200);
    expect(postEvRes.body.event.status).toBe('completed');

    const dashRes = await request(app)
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.stats.completedEvents).toBe(1);

    const actRes = await request(app)
      .get('/api/dashboard/activity')
      .set('Authorization', `Bearer ${token}`);
    expect(actRes.status).toBe(200);
    expect(actRes.body.activity.length).toBeGreaterThan(0);

    // Pagination, agents, executions, verification, risks, and budget shrinking protection
    const listPage = await request(app)
      .get('/api/events?page=1&limit=5')
      .set('Authorization', `Bearer ${token}`);
    expect(listPage.status).toBe(200);
    expect(listPage.body.pagination.total).toBe(1);

    expect(
      (
        await request(app)
          .get(`/api/events/${eventId}/agents`)
          .set('Authorization', `Bearer ${token}`)
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(`/api/events/${eventId}/executions`)
          .set('Authorization', `Bearer ${token}`)
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(`/api/events/${eventId}/verification`)
          .set('Authorization', `Bearer ${token}`)
      ).status
    ).toBe(200);

    // Manual review acceptance is rejected when not in requires_manual_review, then succeeds once flagged
    const rejectAccept = await request(app)
      .post(`/api/events/${eventId}/verification/accept`)
      .set('Authorization', `Bearer ${token}`);
    expect(rejectAccept.status).toBe(400);

    await Event.updateOne({ _id: eventId }, { verificationStatus: 'requires_manual_review' });
    const manualAccept = await request(app)
      .post(`/api/events/${eventId}/verification/accept`)
      .set('Authorization', `Bearer ${token}`);
    expect(manualAccept.status).toBe(200);
    expect(manualAccept.body.event.verificationStatus).toBe('verified');
    expect(manualAccept.body.event.verificationSummary).toContain('Manually reviewed');
    expect(
      (
        await request(app)
          .get(`/api/events/${eventId}/activity`)
          .set('Authorization', `Bearer ${token}`)
      ).status
    ).toBe(200);

    // Budget cannot shrink below existing allocatedBudget without optimization
    const shrinkFail = await request(app)
      .patch(`/api/events/${eventId}/budget`)
      .set('Authorization', `Bearer ${token}`)
      .send({ totalBudget: 10000 });
    expect(shrinkFail.status).toBe(400);

    // Invalid optimize action rejected
    const badOpt = await request(app)
      .post(`/api/events/${eventId}/budget/optimize`)
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'delete_all' });
    expect(badOpt.status).toBe(400);

    // Checklist invalid stepId rejected
    const badChecklist = await request(app)
      .patch(`/api/events/${eventId}/checklist/bad$id`)
      .set('Authorization', `Bearer ${token}`)
      .send({ completed: true });
    expect(badChecklist.status).toBe(400);
  });

  it('revokes JWT on logout across both REST and Socket.IO and supports gated demo-login', async () => {
    const { runSeed } = await import('../src/scripts/seed.js');
    await runSeed();

    const demoLogin = await request(app).post('/api/auth/demo-login').send({ role: 'organizer' });
    expect(demoLogin.status).toBe(200);
    expect(demoLogin.body.user.email).toBe('organizer@threeshots.demo');
    const token = demoLogin.body.token;

    // Logout revokes token
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);
    expect(afterLogout.status).toBe(401);

    // Gated off when ENABLE_DEMO_LOGIN=false
    const prevDemoFlag = env.ENABLE_DEMO_LOGIN;
    env.ENABLE_DEMO_LOGIN = false;
    const disabledDemo = await request(app).post('/api/auth/demo-login').send({ role: 'admin' });
    expect(disabledDemo.status).toBe(403);
    env.ENABLE_DEMO_LOGIN = prevDemoFlag;
  });

  it('enforces Socket.IO JWT authentication and event-room ownership authorization', async () => {
    const userA = await request(app).post('/api/auth/register').send({
      name: 'Socket A',
      email: 'socka@example.com',
      password: 'Password123!',
    });
    const userB = await request(app).post('/api/auth/register').send({
      name: 'Socket B',
      email: 'sockb@example.com',
      password: 'Password123!',
    });

    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userA.body.token}`)
      .send({
        name: 'Socket Room Event',
        category: 'Conference',
        description: 'Testing authenticated room subscription enforcement.',
        date: '2026-12-29',
        startTime: '09:00',
        endTime: '17:00',
        durationHours: 8,
        location: 'Delhi',
        guestCount: 50,
        budget: 50000,
        currency: 'INR',
      });
    const eventId = evRes.body.event._id;

    const httpServer = http.createServer(app);
    const ioServer = initSocketServer(httpServer);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    const port = (httpServer.address() as { port: number }).port;
    const url = `http://127.0.0.1:${port}`;

    // Unauthenticated client rejected
    const unauthSock = ioClient(url, { transports: ['websocket'], reconnection: false });
    await new Promise<void>((resolve) => {
      unauthSock.on('connect_error', (err) => {
        expect(err.message).toContain('Authentication required');
        unauthSock.close();
        resolve();
      });
    });

    // User B denied joining User A's event room
    const sockB = ioClient(url, {
      auth: { token: userB.body.token },
      transports: ['websocket'],
      reconnection: false,
    });
    await new Promise<void>((resolve) => sockB.on('connect', () => resolve()));
    const joinB = await new Promise<{ ok: boolean; error?: string }>((resolve) =>
      sockB.emit('join:event', eventId, resolve)
    );
    expect(joinB.ok).toBe(false);
    expect(joinB.error).toContain('Access denied');
    // Non-string Socket.IO eventId payload safely rejected
    const badJoin = await new Promise<{ ok: boolean; error?: string }>((resolve) =>
      sockB.emit('join:event', { $ne: null }, resolve)
    );
    expect(badJoin.ok).toBe(false);
    expect(badJoin.error).toContain('Invalid event ID');
    sockB.close();

    // User A joins their own event room cleanly
    const sockA = ioClient(url, {
      auth: { token: userA.body.token },
      transports: ['websocket'],
      reconnection: false,
    });
    await new Promise<void>((resolve) => sockA.on('connect', () => resolve()));
    const joinA = await new Promise<{ ok: boolean; error?: string }>((resolve) =>
      sockA.emit('join:event', eventId, resolve)
    );
    expect(joinA.ok).toBe(true);
    sockA.close();

    ioServer.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  it('weatherService handles available forecasts and explicit unavailable states without fabricating data', async () => {
    const fetchWx = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [{ latitude: 12.97, longitude: 77.59, name: 'Bengaluru', country: 'India' }],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            daily: {
              weathercode: [61],
              temperature_2m_max: [29],
              temperature_2m_min: [20],
              precipitation_probability_max: [70],
              precipitation_sum: [8.4],
              windspeed_10m_max: [18],
            },
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchWx);

    const okWx = await getWeatherForecast('Bengaluru', '2026-12-12T00:00:00Z');
    expect(okWx.available).toBe(true);
    expect(okWx.precipitationProbability).toBe(70);
    expect(okWx.risks.length).toBeGreaterThan(0);

    // Beyond 16-day forecast horizon (HTTP 400) falls back to real Open-Meteo Archive baseline
    const fetchArchive = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [{ latitude: 18.52, longitude: 73.85, name: 'Pune', country: 'India' }],
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response('Out of range', { status: 400 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            daily: {
              weathercode: [1],
              temperature_2m_max: [28],
              temperature_2m_min: [15],
              precipitation_sum: [0],
              windspeed_10m_max: [12],
            },
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal('fetch', fetchArchive);
    const baselineWx = await getWeatherForecast('Pune', '2026-12-31T00:00:00Z');
    expect(baselineWx.available).toBe(true);
    expect(baselineWx.isHistoricalBaseline).toBe(true);
    expect(baselineWx.baselineDate).toBe('2025-12-31');
    expect(baselineWx.provider).toBe('Open-Meteo Archive');

    // Unreachable provider returns available: false
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network offline')));
    const offlineWx = await getWeatherForecast('Bengaluru', '2026-12-12T00:00:00Z');
    expect(offlineWx.available).toBe(false);
    expect(offlineWx.unavailableReason).toContain('Network offline');
  });
});
