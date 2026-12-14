import { z } from 'zod';
import { BUDGET_CATEGORIES } from '../models/Budget.js';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const demoLoginSchema = z.object({
  role: z.enum(['admin', 'organizer']),
});

function isEndTimeAfterStartTime(startTime: string, endTime: string): boolean {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return eh * 60 + em > sh * 60 + sm;
}

const baseEventSchema = z.object({
  name: z.string().trim().min(2).max(180),
  category: z.enum([
    'College festival',
    'Workshop',
    'Conference',
    'Birthday',
    'Wedding',
    'Corporate event',
    'Concert',
    'Community event',
    'Custom event',
  ]),
  description: z.string().trim().min(10).max(4000),
  date: z.string().min(4),
  durationHours: z.coerce.number().min(0.5).max(168).default(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:mm format'),
  location: z.string().trim().min(2).max(300),
  isOutdoor: z.boolean().optional().default(false),
  guestCount: z.coerce.number().int().min(1).max(1000000),
  budget: z.coerce.number().min(0),
  currency: z.string().trim().min(3).max(6).default('INR'),
  style: z.string().trim().max(120).optional().default(''),
  requirements: z
    .object({
      activities: z.array(z.string()).default([]),
      catering: z.string().default(''),
      venue: z.string().default(''),
      equipment: z.array(z.string()).default([]),
      special: z.string().default(''),
      budgetPriorities: z.array(z.string()).default([]),
      emergencyReservePercent: z.coerce.number().min(0).max(50).default(10),
    })
    .prefault({}),
});

export const createEventSchema = baseEventSchema.refine(
  (d) => isEndTimeAfterStartTime(d.startTime, d.endTime),
  { message: 'End time must be after start time', path: ['endTime'] }
);

export const venueLayoutElementSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    'stage',
    'seating',
    'entrance',
    'exit',
    'emergency_exit',
    'food_counter',
    'equipment',
  ]),
  label: z.string().trim().min(1).max(80),
  x: z.coerce.number(),
  y: z.coerce.number(),
  width: z.coerce.number().min(0.5),
  depth: z.coerce.number().min(0.5),
  capacity: z.coerce.number().min(0).optional(),
});

export const venueLayoutSchema = z.object({
  widthMeters: z.coerce.number().min(5).max(300),
  depthMeters: z.coerce.number().min(5).max(300),
  elements: z.array(venueLayoutElementSchema).max(80),
});

export const aiLayoutOptimizationOutputSchema = venueLayoutSchema.extend({
  elements: z.array(venueLayoutElementSchema).min(1).max(60),
  rationale: z.string().min(5).max(1500),
  changes: z.array(z.string()).min(1).max(15),
});

export const updateEventSchema = baseEventSchema.partial().extend({
  status: z.enum(['draft', 'planning', 'planned', 'active', 'completed']).optional(),
  venueLayout: venueLayoutSchema.optional(),
});

export const scheduleUpdateSchema = z.object({
  activities: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().trim().min(1).max(200),
      description: z.string().default(''),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      durationMinutes: z.coerce.number().min(1),
      assignedRole: z.string().default('Coordinator'),
      priority: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
      dependencies: z.array(z.string()).default([]),
      exclusiveResources: z.array(z.string()).default([]),
      isPreparation: z.boolean().default(false),
    })
  ),
});

export const budgetUpdateSchema = z.object({
  totalBudget: z.coerce.number().min(0).optional(),
  emergencyReserve: z.coerce.number().min(0).optional(),
  categories: z
    .array(
      z.object({
        category: z.enum(BUDGET_CATEGORIES),
        allocated: z.coerce.number().min(0),
        estimated: z.coerce.number().min(0),
        actual: z.coerce.number().min(0).optional().default(0),
        priceSource: z
          .enum(['user_provided', 'verified_external', 'ai_estimate'])
          .default('user_provided'),
        flexible: z.boolean().default(true),
        notes: z.string().optional().default(''),
      })
    )
    .optional(),
});

export const addExpenseSchema = z.object({
  category: z.enum(BUDGET_CATEGORIES),
  title: z.string().trim().min(1).max(160),
  amount: z.coerce.number().min(0),
  priceSource: z
    .enum(['user_provided', 'verified_external', 'ai_estimate'])
    .default('user_provided'),
  notes: z.string().max(500).optional(),
});

export const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().max(2000).optional().default(''),
  priority: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
  assignedRole: z.string().trim().max(120).default('Event Coordinator'),
  estimatedDurationMinutes: z.coerce.number().min(5).max(10080).default(60),
  deadline: z.string().optional(),
  dependencies: z.array(z.string()).default([]),
  resources: z.array(z.string()).default([]),
  completionCriteria: z.string().optional().default(''),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().max(2000).optional(),
  priority: z.enum(['critical', 'high', 'medium', 'low']).optional(),
  assignedRole: z.string().trim().max(120).optional(),
  status: z.enum(['pending', 'in_progress', 'completed', 'blocked']).optional(),
  estimatedDurationMinutes: z.coerce.number().min(5).max(10080).optional(),
  deadline: z.string().optional(),
});

export const simulationCreateSchema = z.object({
  name: z.string().trim().min(2).max(160),
  guestCount: z.coerce.number().int().min(1).max(1000000),
  budget: z.coerce.number().min(0),
  date: z.string().min(4),
  durationHours: z.coerce.number().min(0.5).max(168),
  location: z.string().trim().min(2).max(300),
  isOutdoor: z.boolean().default(false),
  cateringNotes: z.string().max(1000).optional().default(''),
  resourceNotes: z.string().max(1000).optional().default(''),
});

export const riskUpdateSchema = z.object({
  status: z.enum(['open', 'mitigated', 'accepted', 'resolved']).optional(),
  mitigation: z.string().max(2000).optional(),
  contingencyAction: z.string().max(2000).optional(),
});

export const createVendorSchema = z.object({
  name: z.string().trim().min(2).max(160),
  category: z.enum([
    'Venues',
    'Catering',
    'Decorators',
    'Photographers',
    'Sound and lighting',
    'Transportation',
    'Equipment rentals',
  ]),
  contact: z
    .object({
      phone: z.string().max(40).optional().default(''),
      email: z.string().max(120).optional().default(''),
      person: z.string().max(120).optional().default(''),
    })
    .prefault({}),
  quotedPrice: z.coerce.number().min(0),
  currency: z.string().default('INR'),
  availability: z
    .enum(['available', 'tentative', 'unavailable', 'unverified'])
    .default('unverified'),
  selected: z.boolean().optional().default(false),
  notes: z.string().max(1000).optional().default(''),
});

export const createGuestSchema = z.object({
  name: z.string().trim().min(1).max(140),
  email: z.string().trim().email().toLowerCase(),
  group: z.string().trim().max(80).default('General'),
  rsvpStatus: z.enum(['invited', 'confirmed', 'declined', 'pending']).default('invited'),
  dietaryRequirements: z.string().max(300).optional().default(''),
  accessibilityRequirements: z.string().max(300).optional().default(''),
});

export const checkInSchema = z.object({
  invitationId: z.string().trim().min(4).max(120),
});

export const budgetOptimizeSchema = z.object({
  action: z.enum(['propose', 'approve', 'reject']).default('propose'),
  targetTotalBudget: z.coerce.number().min(0).optional(),
});

export const checklistToggleSchema = z.object({
  completed: z.boolean(),
});

export const simulationBudgetCategorySchema = z.object({
  category: z.enum(BUDGET_CATEGORIES),
  allocated: z.number().min(0),
  estimated: z.number().min(0),
  notes: z.string().optional(),
});

export const updateUserRoleSchema = z.object({
  role: z.enum(['admin', 'organizer']),
});

export const eventListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  status: z.enum(['draft', 'planning', 'planned', 'active', 'completed']).optional(),
});

export const riskListQuerySchema = z.object({
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(['open', 'mitigated', 'accepted', 'resolved']).optional(),
});

export const postEventReportSchema = z.object({
  actualAttendance: z.coerce.number().int().min(0),
  actualExpenses: z.coerce.number().min(0),
  completedTasksCount: z.coerce.number().int().min(0),
  delaysNotes: z.string().max(2000).default(''),
  vendorPerformanceNotes: z.string().max(2000).default(''),
  guestFeedbackSummary: z.string().max(2000).default(''),
  incidentsNotes: z.string().max(2000).default(''),
  overallRating: z.coerce.number().min(1).max(5),
});

// Structured AI Agent Output Schemas
export const mastermindOutputSchema = z.object({
  strategySummary: z.string().min(5),
  missingInformation: z.array(z.string()).default([]),
  executionPhases: z.array(z.string()).default([]),
  tasks: z
    .array(
      z.object({
        taskId: z.string().min(1),
        title: z.string().min(1),
        description: z.string().default(''),
        priority: z.enum(['critical', 'high', 'medium', 'low']),
        assignedRole: z.string().min(1),
        estimatedDurationMinutes: z.number().min(5),
        deadlineOffsetDays: z.number().default(0),
        dependencies: z.array(z.string()).default([]),
        requiredResources: z.array(z.string()).default([]),
        completionCriteria: z.string().default(''),
      })
    )
    .min(1),
});

export const workhorseOutputSchema = z.object({
  executionSummary: z.string().min(5),
  schedule: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1),
        description: z.string().default(''),
        dayOffset: z.number().int().default(0),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
        durationMinutes: z.number().min(1),
        assignedRole: z.string().default('Coordinator'),
        priority: z.enum(['critical', 'high', 'medium', 'low']).default('medium'),
        dependencies: z.array(z.string()).default([]),
        exclusiveResources: z.array(z.string()).default([]),
        isPreparation: z.boolean().default(false),
      })
    )
    .min(1),
  budgetAllocations: z
    .array(
      z.object({
        category: z.enum(BUDGET_CATEGORIES),
        allocated: z.number().min(0),
        estimated: z.number().min(0),
        priceSource: z
          .enum(['user_provided', 'verified_external', 'ai_estimate'])
          .default('ai_estimate'),
        flexible: z.boolean().default(true),
        notes: z.string().default(''),
      })
    )
    .min(1),
  resourceRequirements: z
    .array(
      z.object({
        resource: z.string(),
        quantity: z.string(),
        notes: z.string().default(''),
      })
    )
    .default([]),
  checklist: z
    .array(
      z.object({
        stepId: z.string().min(1),
        taskRef: z.string().default(''),
        action: z.string().min(1),
        ownerRole: z.string().default('Coordinator'),
        completed: z.boolean().default(false),
      })
    )
    .default([]),
  costOptimizations: z.array(z.string()).default([]),
});

export const devilsAdvocateOutputSchema = z.object({
  validationStatus: z.enum(['approved', 'changes_requested', 'rejected']),
  overallSeverity: z.enum(['low', 'medium', 'high', 'critical']),
  auditSummary: z.string().min(5),
  issues: z
    .array(
      z.object({
        severity: z.enum(['low', 'medium', 'high', 'critical']),
        description: z.string().min(3),
        affectedTasks: z.array(z.string()).default([]),
        recommendedCorrection: z.string().min(3),
        responsibleAgent: z.enum(['mastermind', 'workhorse']),
        revalidationRequired: z.boolean().default(true),
      })
    )
    .default([]),
  risks: z
    .array(
      z.object({
        title: z.string().min(2),
        category: z.enum([
          'Financial',
          'Scheduling',
          'Vendor',
          'Weather',
          'Guest experience',
          'Logistics',
          'Safety',
          'Resource availability',
        ]),
        description: z.string().min(3),
        probability: z.number().min(1).max(5),
        impact: z.number().min(1).max(5),
        severity: z.enum(['low', 'medium', 'high', 'critical']),
        affectedTasks: z.array(z.string()).default([]),
        mitigation: z.string().min(2),
        contingencyAction: z.string().min(2),
      })
    )
    .default([]),
});

export type MastermindOutput = z.infer<typeof mastermindOutputSchema>;
export type WorkhorseOutput = z.infer<typeof workhorseOutputSchema>;
export type DevilsAdvocateOutput = z.infer<typeof devilsAdvocateOutputSchema>;
