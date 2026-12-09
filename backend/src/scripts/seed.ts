import bcrypt from 'bcryptjs';
import { addDays, format } from 'date-fns';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { Task } from '../models/Task.js';
import { Schedule } from '../models/Schedule.js';
import { Budget, BUDGET_CATEGORIES } from '../models/Budget.js';
import { Risk } from '../models/Risk.js';
import { Vendor } from '../models/Vendor.js';
import { Guest } from '../models/Guest.js';
import { AgentExecution } from '../models/AgentExecution.js';
import { ActivityLog } from '../models/ActivityLog.js';

export async function runSeed() {
  const adminPasswordHash = await bcrypt.hash(env.DEMO_ADMIN_PASSWORD, 12);
  const organizerPasswordHash = await bcrypt.hash(env.DEMO_ORGANIZER_PASSWORD, 12);

  const adminUser = await User.findOneAndUpdate(
    { email: 'admin@threeshots.demo' },
    {
      name: 'Demo Platform Admin',
      email: 'admin@threeshots.demo',
      password: adminPasswordHash,
      role: 'admin',
      isDemo: true,
    },
    { upsert: true, returnDocument: 'after' }
  );

  const organizerUser = await User.findOneAndUpdate(
    { email: 'organizer@threeshots.demo' },
    {
      name: 'Demo Event Organizer',
      email: 'organizer@threeshots.demo',
      password: organizerPasswordHash,
      role: 'organizer',
      isDemo: true,
    },
    { upsert: true, returnDocument: 'after' }
  );

  // Seed one realistic verified event for Demo Organizer if none exist yet
  const existingEvents = await Event.countDocuments({ ownerId: organizerUser._id });
  if (existingEvents === 0) {
    const eventDate = addDays(new Date(), 10);
    const eventDateStr = format(eventDate, 'yyyy-MM-dd');

    const sampleEvent = await Event.create({
      ownerId: organizerUser._id,
      name: 'Vertex AI Builders Summit 2026',
      category: 'Conference',
      description:
        'Full-day technical conference featuring keynote sessions, live AI architecture workshops, sponsor booths, and evening networking reception for 250 engineers and founders.',
      date: eventDate,
      durationHours: 9,
      startTime: '09:00',
      endTime: '18:00',
      location: 'Bengaluru',
      isOutdoor: false,
      guestCount: 250,
      budget: 350000,
      currency: 'INR',
      style: 'Minimalist Technical Operations',
      requirements: {
        activities: [
          'Opening Keynote',
          'Multi-Agent Workshop',
          'Startup Demo Showcase',
          'Networking Mixer',
        ],
        catering: 'Morning coffee, buffet lunch (veg + vegan options), evening high tea',
        venue: 'Main auditorium for 250 seats plus 2 breakout rooms',
        equipment: [
          'Dual 4K LED screens',
          'Wireless lapel mics',
          'Stage lighting rig',
          'High-density Wi-Fi',
        ],
        special: 'Wheelchair accessibility and live captioning on main stage',
        budgetPriorities: ['Venue', 'Catering', 'Sound and lighting'],
        emergencyReservePercent: 10,
      },
      status: 'planned',
      verificationStatus: 'verified',
      verificationSummary:
        "Verified by Devil's Advocate and deterministic backend checks in 1 cycle(s).",
      lastOrchestrationAt: new Date(),
    });

    await Task.insertMany([
      {
        eventId: sampleEvent._id,
        externalId: 'T1',
        title: 'Lock Auditorium & Breakout Room Contract',
        description:
          'Confirm main hall capacity for 250 guests, AV rigging points, and wheelchair ramps.',
        priority: 'critical',
        assignedRole: 'Venue Lead',
        status: 'completed',
        estimatedDurationMinutes: 120,
        deadline: addDays(eventDate, -14),
        dependencies: [],
        resources: ['Venue Agreement', 'Floor Plan'],
        completionCriteria: 'Signed venue contract with floor plan clearance.',
        source: 'ai',
      },
      {
        eventId: sampleEvent._id,
        externalId: 'T2',
        title: 'Finalize AV, Lighting & Live Captioning Rig',
        description: 'Book dual 4K LED screens, wireless mics, and redundancy audio mixer.',
        priority: 'high',
        assignedRole: 'AV Production Lead',
        status: 'in_progress',
        estimatedDurationMinutes: 180,
        deadline: addDays(eventDate, -7),
        dependencies: ['T1'],
        resources: ['Main Stage', 'AV Rig'],
        completionCriteria: 'Soundcheck and captioning latency test passed.',
        source: 'ai',
      },
      {
        eventId: sampleEvent._id,
        externalId: 'T3',
        title: 'Confirm Catering Menu & Dietary Counts',
        description: 'Coordinate veg, vegan, and allergen-free meal counts for 250 attendees.',
        priority: 'high',
        assignedRole: 'Hospitality Coordinator',
        status: 'pending',
        estimatedDurationMinutes: 90,
        deadline: addDays(eventDate, -4),
        dependencies: ['T1'],
        resources: ['Catering Counter'],
        completionCriteria: 'Final headcount sheet shared with caterer.',
        source: 'ai',
      },
      {
        eventId: sampleEvent._id,
        externalId: 'T4',
        title: 'Deploy QR Check-In Desks & Badge Printing',
        description: 'Prepare 2 check-in tablets with ThreeShots QR verification scanners.',
        priority: 'medium',
        assignedRole: 'Guest Operations Lead',
        status: 'pending',
        estimatedDurationMinutes: 60,
        deadline: addDays(eventDate, -1),
        dependencies: ['T1'],
        resources: ['Registration Desk'],
        completionCriteria: 'Test scan verifies and rejects duplicate check-in.',
        source: 'ai',
      },
    ]);

    await Schedule.create({
      eventId: sampleEvent._id,
      activities: [
        {
          id: 'S0',
          title: 'Stage Rigging & Soundcheck',
          description: 'Pre-event AV calibration and Wi-Fi load check',
          date: format(addDays(eventDate, -1), 'yyyy-MM-dd'),
          startTime: '15:00',
          endTime: '18:00',
          durationMinutes: 180,
          assignedRole: 'AV Production Lead',
          priority: 'high',
          dependencies: [],
          exclusiveResources: ['Main Stage', 'AV Rig'],
          isPreparation: true,
        },
        {
          id: 'S1',
          title: 'Guest Registration & Morning Coffee',
          description: 'QR check-in at main lobby and networking coffee',
          date: eventDateStr,
          startTime: '09:00',
          endTime: '10:00',
          durationMinutes: 60,
          assignedRole: 'Guest Operations Lead',
          priority: 'high',
          dependencies: ['S0'],
          exclusiveResources: ['Registration Desk'],
          isPreparation: false,
        },
        {
          id: 'S2',
          title: 'Opening Keynote: Autonomous Event Ops',
          description: 'Plenary keynote in main auditorium',
          date: eventDateStr,
          startTime: '10:00',
          endTime: '11:30',
          durationMinutes: 90,
          assignedRole: 'Program Director',
          priority: 'critical',
          dependencies: ['S1'],
          exclusiveResources: ['Main Stage', 'AV Rig'],
          isPreparation: false,
        },
        {
          id: 'S3',
          title: 'Buffet Lunch & Sponsor Showcase',
          description: 'Staggered lunch service across two buffet lines',
          date: eventDateStr,
          startTime: '12:30',
          endTime: '14:00',
          durationMinutes: 90,
          assignedRole: 'Hospitality Coordinator',
          priority: 'medium',
          dependencies: ['S2'],
          exclusiveResources: ['Catering Counter'],
          isPreparation: false,
        },
        {
          id: 'S4',
          title: 'Hands-on Multi-Agent Architecture Workshop',
          description: 'Technical deep dive and Q&A',
          date: eventDateStr,
          startTime: '14:15',
          endTime: '16:30',
          durationMinutes: 135,
          assignedRole: 'Technical Lead',
          priority: 'high',
          dependencies: ['S3'],
          exclusiveResources: ['Main Stage', 'AV Rig'],
          isPreparation: false,
        },
        {
          id: 'S5',
          title: 'Closing Panel & Evening Networking Mixer',
          description: 'Wrap-up remarks and high tea',
          date: eventDateStr,
          startTime: '16:45',
          endTime: '18:00',
          durationMinutes: 75,
          assignedRole: 'Program Director',
          priority: 'medium',
          dependencies: ['S4'],
          exclusiveResources: ['Main Stage'],
          isPreparation: false,
        },
      ],
      conflicts: [],
      isValid: true,
      lastValidatedAt: new Date(),
    });

    const catAllocations: Record<string, number> = {
      Venue: 110000,
      Catering: 95000,
      Decoration: 15000,
      'Sound and lighting': 42000,
      Photography: 18000,
      Marketing: 15000,
      Transportation: 8000,
      Staff: 12000,
      Equipment: 0,
      Miscellaneous: 0,
      'Emergency reserve': 35000,
    };

    await Budget.create({
      eventId: sampleEvent._id,
      currency: 'INR',
      totalBudget: 350000,
      allocatedBudget: 350000,
      estimatedExpenses: 350000,
      actualExpenses: 110000,
      emergencyReserve: 35000,
      categories: BUDGET_CATEGORIES.map((category) => ({
        category,
        allocated: catAllocations[category] || 0,
        estimated: catAllocations[category] || 0,
        actual: category === 'Venue' ? 110000 : 0,
        priceSource: category === 'Venue' ? 'user_provided' : 'ai_estimate',
        flexible: category !== 'Venue' && category !== 'Emergency reserve',
        notes: category === 'Venue' ? 'Confirmed advance booking' : 'AI baseline estimate',
      })),
      expenses: [
        {
          id: 'exp_seed_1',
          category: 'Venue',
          title: 'Convention Auditorium Booking Deposit',
          amount: 110000,
          priceSource: 'user_provided',
          date: new Date(),
          notes: 'Invoice #VA-2026-88',
        },
      ],
      costOptimizations: [
        'Combine stage lighting and captioning AV package with a single vendor for ~12% bundle savings.',
        'Use digital QR passes instead of printed lanyards where appropriate to save marketing/print overhead.',
      ],
    });

    await Risk.insertMany([
      {
        eventId: sampleEvent._id,
        title: 'High-Density Wi-Fi Saturation During Workshop',
        category: 'Logistics',
        description:
          '250 concurrent attendees running live workshop environments could saturate standard venue Wi-Fi.',
        probability: 4,
        impact: 4,
        severity: 'high',
        affectedTasks: ['T2'],
        mitigation: 'Provision dedicated dual-band enterprise APs with 1Gbps fiber uplink.',
        contingencyAction: 'Pre-stage offline workshop starter bundles on local USB/LAN server.',
        source: 'devils_advocate',
        isAssumption: true,
        status: 'open',
      },
      {
        eventId: sampleEvent._id,
        title: 'Lunch Queue Bottleneck at 12:30 PM',
        category: 'Guest experience',
        description: 'Single buffet line for 250 guests creates >25 minute wait times.',
        probability: 3,
        impact: 3,
        severity: 'medium',
        affectedTasks: ['T3'],
        mitigation: 'Operate 2 double-sided buffet stations with clear dietary signage.',
        contingencyAction: 'Stagger workshop dismissal by 10 minutes per track.',
        source: 'devils_advocate',
        isAssumption: true,
        status: 'mitigated',
      },
    ]);

    await Vendor.insertMany([
      {
        eventId: sampleEvent._id,
        name: 'Koramangala Tech Convention Hall',
        category: 'Venues',
        contact: {
          person: 'Rohan Nair',
          phone: '+91-98000-11223',
          email: 'bookings@ktchall.example',
        },
        quotedPrice: 110000,
        currency: 'INR',
        availability: 'available',
        selected: true,
        notes: 'Includes 250 theater seats and 2 breakout rooms.',
        priceSource: 'user_provided',
      },
      {
        eventId: sampleEvent._id,
        name: 'Deccan Artisan Catering',
        category: 'Catering',
        contact: {
          person: 'Meera Rao',
          phone: '+91-98000-44556',
          email: 'events@deccancatering.example',
        },
        quotedPrice: 92500,
        currency: 'INR',
        availability: 'tentative',
        selected: false,
        notes: '₹370/plate quote for 250 guests (veg + vegan).',
        priceSource: 'user_provided',
      },
    ]);

    await Guest.insertMany([
      {
        eventId: sampleEvent._id,
        name: 'Ananya Sharma',
        email: 'ananya.sharma@example.com',
        group: 'Speakers',
        rsvpStatus: 'confirmed',
        dietaryRequirements: 'Vegetarian',
        accessibilityRequirements: '',
        invitationId: 'TS-DEMO-ANANYA01',
        checkInStatus: 'not_checked_in',
      },
      {
        eventId: sampleEvent._id,
        name: 'Vikram Patel',
        email: 'vikram.patel@example.com',
        group: 'VIP',
        rsvpStatus: 'confirmed',
        dietaryRequirements: 'None',
        accessibilityRequirements: 'Front-row aisle seat',
        invitationId: 'TS-DEMO-VIKRAM02',
        checkInStatus: 'checked_in',
        checkedInAt: new Date(),
      },
      {
        eventId: sampleEvent._id,
        name: 'Priya Menon',
        email: 'priya.menon@example.com',
        group: 'Attendees',
        rsvpStatus: 'invited',
        dietaryRequirements: 'Vegan',
        accessibilityRequirements: '',
        invitationId: 'TS-DEMO-PRIYA03',
        checkInStatus: 'not_checked_in',
      },
    ]);

    const runId = 'run_seed_demo_01';
    const mmExec = await AgentExecution.create({
      eventId: sampleEvent._id,
      runId,
      agentType: 'mastermind',
      status: 'completed',
      durationMs: 1840,
      cycleNumber: 1,
      retryCount: 0,
      input: { eventName: sampleEvent.name, guestCount: 250, budget: 350000 },
      output: {
        strategySummary:
          '4-phase execution strategy prioritizing venue lock, redundant AV/Wi-Fi, and staggered catering.',
        tasksCount: 4,
      },
    });

    const whExec = await AgentExecution.create({
      eventId: sampleEvent._id,
      runId,
      agentType: 'workhorse',
      status: 'completed',
      durationMs: 2150,
      cycleNumber: 1,
      retryCount: 0,
      parentExecutionId: mmExec._id,
      input: { mastermindTasks: 4, budgetCeiling: 350000 },
      output: {
        executionSummary:
          'Built conflict-free 6-slot schedule and INR 3,50,000 allocation including 10% emergency reserve.',
      },
    });

    await AgentExecution.create({
      eventId: sampleEvent._id,
      runId,
      agentType: 'devils_advocate',
      status: 'completed',
      durationMs: 1490,
      cycleNumber: 1,
      retryCount: 0,
      parentExecutionId: whExec._id,
      input: { deterministicPassed: true },
      output: {
        validationStatus: 'approved',
        overallSeverity: 'medium',
        auditSummary:
          'No schedule overlaps or budget ceiling breaches found. Flagged Wi-Fi saturation and lunch queue risks.',
        issues: [],
      },
      validationFindings: {
        passed: true,
        scheduleConflicts: [],
        budgetIssues: [],
        taskGraphIssues: [],
      },
    });

    await ActivityLog.create({
      eventId: sampleEvent._id,
      userId: organizerUser._id,
      actor: 'Seed Script',
      action: 'DEMO_WORKSPACE_INITIALIZED',
      details: 'Seeded verified demonstration conference event for Demo Event Organizer.',
    });
  }

  return { adminUser, organizerUser };
}

// Execute when run directly as CLI script
const isDirectRun = process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');
if (isDirectRun) {
  connectDB()
    .then(() => runSeed())
    .then(({ adminUser, organizerUser }) => {
      console.log('Seeded Demo Accounts:');
      console.log(`  Admin:     ${adminUser.email}`);
      console.log(`  Organizer: ${organizerUser.email}`);
      return disconnectDB();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
