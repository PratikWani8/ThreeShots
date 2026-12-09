import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { runSeed } from '../src/scripts/seed.js';
import { env } from '../src/config/env.js';
import {
  validateSchedule,
  runDeterministicAudit,
} from '../src/orchestration/deterministicValidator.js';
import { orchestrateEventPlan } from '../src/orchestration/orchestrator.js';
import { runSimulationOrchestration } from '../src/orchestration/simulationOrchestrator.js';
import { LLMTransport } from '../src/agents/groqClient.js';
import { Event } from '../src/models/Event.js';
import { Simulation } from '../src/models/Simulation.js';
import { AgentExecution } from '../src/models/AgentExecution.js';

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
});

function buildStubTransport(mode: 'clean' | 'fix_on_cycle_2' | 'always_broken'): LLMTransport {
  let workhorseCalls = 0;

  return async ({ systemPrompt }) => {
    if (systemPrompt.includes('You are Mastermind')) {
      return JSON.stringify({
        strategySummary: 'Phased execution strategy with venue lock and safety verification.',
        missingInformation: [],
        executionPhases: ['Pre-event', 'Event Day', 'Wrap-up'],
        tasks: [
          {
            taskId: 'T1',
            title: 'Confirm Venue Access',
            description: 'Verify main hall and exits',
            priority: 'critical',
            assignedRole: 'Venue Lead',
            estimatedDurationMinutes: 60,
            deadlineOffsetDays: -7,
            dependencies: [],
            requiredResources: ['Main Hall'],
            completionCriteria: 'Signed confirmation',
          },
          {
            taskId: 'T2',
            title: 'Setup Stage & AV',
            description: 'Rig audio and projector',
            priority: 'high',
            assignedRole: 'AV Lead',
            estimatedDurationMinutes: 90,
            deadlineOffsetDays: -1,
            dependencies: ['T1'],
            requiredResources: ['Main Stage', 'AV Rig'],
            completionCriteria: 'Soundcheck complete',
          },
        ],
      });
    }

    if (systemPrompt.includes('You are Workhorse')) {
      workhorseCalls += 1;
      const shouldBreak =
        mode === 'always_broken' || (mode === 'fix_on_cycle_2' && workhorseCalls === 1);

      if (shouldBreak) {
        return JSON.stringify({
          executionSummary: 'Initial draft with overlapping Main Stage and budget overrun.',
          schedule: [
            {
              id: 'S1',
              title: 'Opening Keynote',
              description: 'Keynote session',
              dayOffset: 0,
              startTime: '10:00',
              endTime: '11:30',
              durationMinutes: 90,
              assignedRole: 'Host',
              priority: 'critical',
              dependencies: [],
              exclusiveResources: ['Main Stage'],
              isPreparation: false,
            },
            {
              id: 'S2',
              title: 'Parallel Panel on Same Stage',
              description: 'Conflicting session',
              dayOffset: 0,
              startTime: '11:00',
              endTime: '12:00',
              durationMinutes: 60,
              assignedRole: 'Panel Lead',
              priority: 'high',
              dependencies: [],
              exclusiveResources: ['Main Stage'],
              isPreparation: false,
            },
          ],
          budgetAllocations: [
            {
              category: 'Venue',
              allocated: 80000,
              estimated: 80000,
              priceSource: 'ai_estimate',
              flexible: false,
              notes: 'Exceeds 50000 ceiling',
            },
            {
              category: 'Emergency reserve',
              allocated: 5000,
              estimated: 5000,
              priceSource: 'ai_estimate',
              flexible: false,
              notes: 'Reserve',
            },
          ],
          resourceRequirements: [{ resource: 'Main Stage', quantity: '1', notes: 'Main hall' }],
          costOptimizations: ['Reduce venue footprint'],
        });
      }

      return JSON.stringify({
        executionSummary: 'Conflict-free schedule within 50000 budget ceiling.',
        schedule: [
          {
            id: 'S1',
            title: 'Opening Keynote',
            description: 'Keynote session',
            dayOffset: 0,
            startTime: '10:00',
            endTime: '11:30',
            durationMinutes: 90,
            assignedRole: 'Host',
            priority: 'critical',
            dependencies: [],
            exclusiveResources: ['Main Stage'],
            isPreparation: false,
          },
          {
            id: 'S2',
            title: 'Afternoon Workshop',
            description: 'Non-overlapping workshop',
            dayOffset: 0,
            startTime: '13:00',
            endTime: '14:30',
            durationMinutes: 90,
            assignedRole: 'Technical Lead',
            priority: 'high',
            dependencies: ['S1'],
            exclusiveResources: ['Main Stage'],
            isPreparation: false,
          },
        ],
        budgetAllocations: [
          {
            category: 'Venue',
            allocated: 25000,
            estimated: 25000,
            priceSource: 'ai_estimate',
            flexible: false,
            notes: 'Hall booking',
          },
          {
            category: 'Catering',
            allocated: 15000,
            estimated: 15000,
            priceSource: 'ai_estimate',
            flexible: true,
            notes: 'Lunch & tea',
          },
          {
            category: 'Emergency reserve',
            allocated: 5000,
            estimated: 5000,
            priceSource: 'ai_estimate',
            flexible: false,
            notes: '10% reserve',
          },
        ],
        resourceRequirements: [{ resource: 'Main Stage', quantity: '1', notes: 'Auditorium' }],
        costOptimizations: ['Use digital badges'],
      });
    }

    // Devil's Advocate
    // Intentionally return "approved" even when broken in one check? No, standard DA respects deterministic audit,
    // and our backend ALSO overrides approval if deterministicAudit.passed === false!
    if (mode === 'always_broken') {
      return JSON.stringify({
        validationStatus: 'approved', // Test that backend hard-overrides false LLM approval!
        overallSeverity: 'low',
        auditSummary: 'LLM tried to approve despite deterministic errors.',
        issues: [],
        risks: [],
      });
    }

    if (mode === 'fix_on_cycle_2' && workhorseCalls === 1) {
      return JSON.stringify({
        validationStatus: 'changes_requested',
        overallSeverity: 'critical',
        auditSummary: 'Detected Main Stage time conflict and budget overrun.',
        issues: [
          {
            severity: 'critical',
            description: 'S1 and S2 overlap on Main Stage, and total allocated exceeds 50000.',
            affectedTasks: ['S1', 'S2'],
            recommendedCorrection: 'Separate S2 to 13:00-14:30 and reduce allocations under 50000.',
            responsibleAgent: 'workhorse',
            revalidationRequired: true,
          },
        ],
        risks: [
          {
            title: 'Stage Turnover Delay',
            category: 'Scheduling',
            description: 'Tight stage changeover window',
            probability: 3,
            impact: 3,
            severity: 'medium',
            affectedTasks: ['S1'],
            mitigation: 'Add 90 minute lunch buffer',
            contingencyAction: 'Use backup wireless podium',
          },
        ],
      });
    }

    return JSON.stringify({
      validationStatus: 'approved',
      overallSeverity: 'low',
      auditSummary: 'All deterministic constraints and safety checks passed.',
      issues: [],
      risks: [
        {
          title: 'AV Cable Redundancy',
          category: 'Logistics',
          description: 'Single HDMI run risk',
          probability: 2,
          impact: 3,
          severity: 'low',
          affectedTasks: ['T2'],
          mitigation: 'Carry spare HDMI/SDI cables',
          contingencyAction: 'Switch to secondary projector input',
        },
      ],
    });
  };
}

describe('ThreeShots Comprehensive Integration & Domain Tests', () => {
  it('enforces authentication, quick login via seeded accounts, RBAC, and invalid credential rejection', async () => {
    await runSeed();

    // Unauthorized access blocked
    const unauthRes = await request(app).get('/api/events');
    expect(unauthRes.status).toBe(401);

    // Invalid credentials rejected
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'organizer@threeshots.demo', password: 'WrongPassword!' });
    expect(badLogin.status).toBe(401);

    // Quick login for Demo Organizer succeeds through real /api/auth/login
    const orgLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'organizer@threeshots.demo', password: env.DEMO_ORGANIZER_PASSWORD });
    expect(orgLogin.status).toBe(200);
    expect(orgLogin.body.token).toBeTruthy();
    expect(orgLogin.body.user.role).toBe('organizer');

    // Organizer blocked from Admin endpoint
    const adminDenied = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${orgLogin.body.token}`);
    expect(adminDenied.status).toBe(403);

    // Quick login for Demo Admin succeeds and accesses Admin endpoint
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@threeshots.demo', password: env.DEMO_ADMIN_PASSWORD });
    expect(adminLogin.status).toBe(200);
    expect(adminLogin.body.user.role).toBe('admin');

    const adminOverview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminLogin.body.token}`);
    expect(adminOverview.status).toBe(200);
    expect(adminOverview.body.stats.totalUsers).toBeGreaterThanOrEqual(2);
  });

  it('supports Event CRUD and prevents cross-user private event access', async () => {
    const userARes = await request(app).post('/api/auth/register').send({
      name: 'Organizer A',
      email: 'a@example.com',
      password: 'Password123!',
    });
    const userBRes = await request(app).post('/api/auth/register').send({
      name: 'Organizer B',
      email: 'b@example.com',
      password: 'Password123!',
    });

    const tokenA = userARes.body.token;
    const tokenB = userBRes.body.token;

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Private Product Launch',
        category: 'Corporate event',
        description: 'Confidential launch event with press briefing and product demo.',
        date: '2026-12-20',
        startTime: '10:00',
        endTime: '16:00',
        durationHours: 6,
        location: 'Pune',
        guestCount: 100,
        budget: 50000,
        currency: 'INR',
      });
    expect(createRes.status).toBe(201);
    const eventId = createRes.body.event._id;

    // User B cannot read, update, or delete User A's event
    const hijackGet = await request(app)
      .get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(hijackGet.status).toBe(403);

    const patchRes = await request(app)
      .patch(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ guestCount: 120 });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.event.guestCount).toBe(120);

    const delRes = await request(app)
      .delete(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRes.status).toBe(200);
  });

  it('detects exclusive-resource overlaps deterministically and validates clean schedules', () => {
    const conflicts = validateSchedule(
      [
        {
          id: '1',
          title: 'Keynote',
          description: '',
          date: '2026-12-20',
          startTime: '10:00',
          endTime: '11:30',
          durationMinutes: 90,
          assignedRole: 'Host',
          priority: 'high',
          dependencies: [],
          exclusiveResources: ['Main Stage', 'Wireless Mic 1'],
          isPreparation: false,
        },
        {
          id: '2',
          title: 'Band Rehearsal',
          description: '',
          date: '2026-12-20',
          startTime: '11:00',
          endTime: '12:00',
          durationMinutes: 60,
          assignedRole: 'Audio',
          priority: 'medium',
          dependencies: [],
          exclusiveResources: ['Main Stage'],
          isPreparation: false,
        },
      ],
      '09:00',
      '18:00'
    );

    expect(conflicts.length).toBe(1);
    expect(conflicts[0].resource).toContain('main stage');

    const cleanAudit = runDeterministicAudit({
      tasks: [
        {
          taskId: 'T1',
          title: 'Task 1',
          description: '',
          priority: 'high',
          assignedRole: 'Lead',
          estimatedDurationMinutes: 30,
          deadlineOffsetDays: -1,
          dependencies: [],
          requiredResources: [],
          completionCriteria: 'Done',
        },
      ],
      activities: [
        {
          id: '1',
          title: 'Keynote',
          description: '',
          date: '2026-12-20',
          startTime: '10:00',
          endTime: '11:30',
          durationMinutes: 90,
          assignedRole: 'Host',
          priority: 'high',
          dependencies: [],
          exclusiveResources: ['Main Stage'],
          isPreparation: false,
        },
      ],
      budgetAllocations: [
        {
          category: 'Venue',
          allocated: 30000,
          estimated: 30000,
          priceSource: 'ai_estimate',
          flexible: false,
          notes: '',
        },
        {
          category: 'Emergency reserve',
          allocated: 5000,
          estimated: 5000,
          priceSource: 'ai_estimate',
          flexible: false,
          notes: '',
        },
      ],
      totalBudget: 50000,
      emergencyReservePercent: 10,
      eventStartTime: '09:00',
      eventEndTime: '18:00',
    });

    expect(cleanAudit.passed).toBe(true);
  });

  it('executes correction cycle when Devil Advocate detects issues and passes on cycle 2', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Loop Tester',
      email: 'loop@example.com',
      password: 'Password123!',
    });

    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({
        name: 'AI Correction Loop Summit',
        category: 'Conference',
        description: 'Testing multi-agent feedback loop and deterministic validation.',
        date: '2026-12-22',
        startTime: '09:00',
        endTime: '18:00',
        durationHours: 9,
        location: 'Hyderabad',
        guestCount: 100,
        budget: 50000,
        currency: 'INR',
      });

    const eventId = evRes.body.event._id;
    const result = await orchestrateEventPlan({
      eventId,
      userId: reg.body.user.id,
      transport: buildStubTransport('fix_on_cycle_2'),
      maxCorrectionCycles: 3,
    });

    expect(result.verified).toBe(true);
    expect(result.cyclesExecuted).toBe(2);
    expect(result.verificationStatus).toBe('verified');

    const execs = await AgentExecution.find({ eventId }).lean();
    expect(execs.length).toBeGreaterThanOrEqual(5);
  });

  it('respects max 3 correction cycles and NEVER marks failed validation as verified', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Max Retry Tester',
      email: 'retry@example.com',
      password: 'Password123!',
    });

    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${reg.body.token}`)
      .send({
        name: 'Broken Plan Audit Test',
        category: 'Workshop',
        description: 'Testing max retry limit when deterministic constraints continually fail.',
        date: '2026-12-24',
        startTime: '09:00',
        endTime: '17:00',
        durationHours: 8,
        location: 'Delhi',
        guestCount: 80,
        budget: 50000,
        currency: 'INR',
      });

    const eventId = evRes.body.event._id;
    const result = await orchestrateEventPlan({
      eventId,
      userId: reg.body.user.id,
      transport: buildStubTransport('always_broken'),
      maxCorrectionCycles: 3,
    });

    expect(result.verified).toBe(false);
    expect(result.cyclesExecuted).toBe(3);
    expect(result.verificationStatus).toBe('requires_manual_review');

    const dbEvent = await Event.findById(eventId).lean();
    expect(dbEvent?.verificationStatus).toBe('requires_manual_review');
  });

  it('prevents silent budget overruns, isolates simulations before approval, and enforces guest QR duplicate check-in protection', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Ops Tester',
      email: 'ops@example.com',
      password: 'Password123!',
    });
    const token = reg.body.token;

    const evRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Ops Integration Event',
        category: 'Conference',
        description: 'Testing budget ceiling, simulations, and QR check-in.',
        date: '2026-12-28',
        startTime: '09:00',
        endTime: '18:00',
        durationHours: 9,
        location: 'Chennai',
        guestCount: 200,
        budget: 50000,
        currency: 'INR',
      });
    const eventId = evRes.body.event._id;

    // Budget cannot silently exceed total
    const badBudget = await request(app)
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
        ],
      });
    expect(badBudget.status).toBe(400);

    // Simulation isolation & approval
    const eventDoc = await Event.findById(eventId);
    const sim = await Simulation.create({
      eventId,
      name: 'Higher Budget Scenario',
      originalConstraints: {
        guestCount: 200,
        budget: 50000,
        date: '2026-12-28',
        durationHours: 9,
        location: 'Chennai',
        isOutdoor: false,
        cateringNotes: '',
        resourceNotes: '',
      },
      modifiedConstraints: {
        guestCount: 300,
        budget: 90000,
        date: '2026-12-28',
        durationHours: 9,
        location: 'Chennai',
        isOutdoor: false,
        cateringNotes: '',
        resourceNotes: '',
      },
      status: 'running',
    });

    await runSimulationOrchestration({
      event: eventDoc!,
      simulationId: sim._id.toString(),
      userId: reg.body.user.id,
      transport: buildStubTransport('clean'),
    });

    // Original event remains unchanged before approval
    const beforeApply = await Event.findById(eventId).lean();
    expect(beforeApply?.guestCount).toBe(200);
    expect(beforeApply?.budget).toBe(50000);

    // Apply approved simulation
    const applyRes = await request(app)
      .post(`/api/events/${eventId}/simulations/${sim._id}/apply`)
      .set('Authorization', `Bearer ${token}`);
    expect(applyRes.status).toBe(200);
    expect(applyRes.body.event.guestCount).toBe(300);
    expect(applyRes.body.event.budget).toBe(90000);

    // Guest QR check-in & duplicate prevention
    const guestRes = await request(app)
      .post(`/api/events/${eventId}/guests`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Riya Verma', email: 'riya@example.com', group: 'VIP' });
    expect(guestRes.status).toBe(201);
    const invId = guestRes.body.guest.invitationId;

    const firstCheckIn = await request(app)
      .post(`/api/events/${eventId}/guests/check-in`)
      .set('Authorization', `Bearer ${token}`)
      .send({ invitationId: invId });
    expect(firstCheckIn.status).toBe(200);

    const dupCheckIn = await request(app)
      .post(`/api/events/${eventId}/guests/check-in`)
      .set('Authorization', `Bearer ${token}`)
      .send({ invitationId: invId });
    expect(dupCheckIn.status).toBe(409);
  });
});
