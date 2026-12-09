import { IScheduleActivity, IScheduleConflict } from '../models/Schedule.js';
import { BUDGET_CATEGORIES, BudgetCategoryName, IBudgetCategoryItem } from '../models/Budget.js';
import { MastermindOutput, WorkhorseOutput } from '../validators/schemas.js';

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

export interface DeterministicAuditResult {
  passed: boolean;
  scheduleConflicts: IScheduleConflict[];
  budgetIssues: string[];
  taskGraphIssues: string[];
  computedAllocatedBudget: number;
  computedTotalBudget: number;
  computedEmergencyReserve: number;
}

export function validateTaskGraph(tasks: MastermindOutput['tasks']): string[] {
  const issues: string[] = [];
  const taskIds = new Set(tasks.map((t) => t.taskId));

  for (const task of tasks) {
    for (const dep of task.dependencies) {
      if (!taskIds.has(dep)) {
        issues.push(`Task "${task.taskId}" references unknown dependency "${dep}".`);
      }
      if (dep === task.taskId) {
        issues.push(`Task "${task.taskId}" cannot depend on itself.`);
      }
    }
  }

  // Cycle detection via 3-color DFS
  const state = new Map<string, 'unvisited' | 'visiting' | 'visited'>();
  const adj = new Map<string, string[]>();
  for (const t of tasks) {
    state.set(t.taskId, 'unvisited');
    adj.set(t.taskId, t.dependencies);
  }

  const hasCycle = (node: string): boolean => {
    state.set(node, 'visiting');
    for (const dep of adj.get(node) || []) {
      if (!state.has(dep)) continue;
      if (state.get(dep) === 'visiting') return true;
      if (state.get(dep) === 'unvisited' && hasCycle(dep)) return true;
    }
    state.set(node, 'visited');
    return false;
  };

  for (const t of tasks) {
    if (state.get(t.taskId) === 'unvisited' && hasCycle(t.taskId)) {
      issues.push(`Circular task dependency detected involving "${t.taskId}".`);
      break;
    }
  }

  return issues;
}

export function validateSchedule(
  activities: IScheduleActivity[],
  eventStartTime: string,
  eventEndTime: string
): IScheduleConflict[] {
  const conflicts: IScheduleConflict[] = [];
  const evStart = timeToMinutes(eventStartTime);
  const evEnd = timeToMinutes(eventEndTime);

  for (const act of activities) {
    const s = timeToMinutes(act.startTime);
    const e = timeToMinutes(act.endTime);
    if (s < 0 || e < 0 || e <= s) {
      conflicts.push({
        activityAId: act.id,
        activityATitle: act.title,
        reason: `Invalid time range (${act.startTime} - ${act.endTime}) for "${act.title}".`,
        severity: 'critical',
      });
    } else if (
      !act.isPreparation &&
      evStart >= 0 &&
      evEnd > evStart &&
      (s < evStart || e > evEnd)
    ) {
      conflicts.push({
        activityAId: act.id,
        activityATitle: act.title,
        reason: `Main event activity "${act.title}" (${act.startTime}-${act.endTime}) falls outside event window (${eventStartTime}-${eventEndTime}).`,
        severity: 'high',
      });
    }
  }

  // Exclusive resource overlap detection
  for (let i = 0; i < activities.length; i++) {
    for (let j = i + 1; j < activities.length; j++) {
      const a = activities[i];
      const b = activities[j];
      if (a.date !== b.date) continue;

      const sA = timeToMinutes(a.startTime);
      const eA = timeToMinutes(a.endTime);
      const sB = timeToMinutes(b.startTime);
      const eB = timeToMinutes(b.endTime);
      if (sA < 0 || eA <= sA || sB < 0 || eB <= sB) continue;

      const overlaps = sA < eB && sB < eA;
      if (!overlaps) continue;

      const resourcesA = a.exclusiveResources.map((r) => r.trim().toLowerCase()).filter(Boolean);
      const resourcesB = b.exclusiveResources.map((r) => r.trim().toLowerCase()).filter(Boolean);
      const shared = resourcesA.filter((r) => resourcesB.includes(r));

      if (shared.length > 0) {
        conflicts.push({
          activityAId: a.id,
          activityBId: b.id,
          activityATitle: a.title,
          activityBTitle: b.title,
          resource: shared.join(', '),
          reason: `Exclusive resource conflict on [${shared.join(', ')}] between "${a.title}" (${a.startTime}-${a.endTime}) and "${b.title}" (${b.startTime}-${b.endTime}).`,
          severity: 'critical',
        });
      }
    }
  }

  return conflicts;
}

export function validateBudgetAllocations(
  allocations: WorkhorseOutput['budgetAllocations'],
  totalBudget: number,
  emergencyReservePercent: number
): {
  issues: string[];
  totalAllocated: number;
  emergencyReserve: number;
  normalizedCategories: IBudgetCategoryItem[];
} {
  const issues: string[] = [];
  const byCategory = new Map<BudgetCategoryName, IBudgetCategoryItem>();

  for (const cat of BUDGET_CATEGORIES) {
    byCategory.set(cat, {
      category: cat,
      allocated: 0,
      estimated: 0,
      actual: 0,
      priceSource: 'ai_estimate',
      flexible: cat !== 'Venue' && cat !== 'Emergency reserve',
      notes: '',
    });
  }

  for (const item of allocations) {
    if (item.allocated < 0 || item.estimated < 0) {
      issues.push(`Negative budget value detected in category "${item.category}".`);
    }
    byCategory.set(item.category, {
      category: item.category,
      allocated: Math.round(item.allocated * 100) / 100,
      estimated: Math.round(item.estimated * 100) / 100,
      actual: 0,
      priceSource: item.priceSource,
      flexible:
        item.category === 'Venue' || item.category === 'Emergency reserve' ? false : item.flexible,
      notes: item.notes,
    });
  }

  const normalizedCategories = Array.from(byCategory.values());
  const totalAllocated =
    Math.round(normalizedCategories.reduce((sum, c) => sum + c.allocated, 0) * 100) / 100;
  const reserveEntry = byCategory.get('Emergency reserve');
  const emergencyReserve = reserveEntry?.allocated ?? 0;

  if (totalAllocated > totalBudget + 0.01) {
    issues.push(
      `Total allocated budget (${totalAllocated}) exceeds available event budget (${totalBudget}) by ${(totalAllocated - totalBudget).toFixed(2)}.`
    );
  }

  const expectedMinReserve = Math.round(totalBudget * (emergencyReservePercent / 100) * 0.5);
  if (emergencyReservePercent > 0 && emergencyReserve < expectedMinReserve && totalBudget > 0) {
    issues.push(
      `Emergency reserve (${emergencyReserve}) is significantly below target ${emergencyReservePercent}% threshold.`
    );
  }

  return { issues, totalAllocated, emergencyReserve, normalizedCategories };
}

export function runDeterministicAudit(params: {
  tasks: MastermindOutput['tasks'];
  activities: IScheduleActivity[];
  budgetAllocations: WorkhorseOutput['budgetAllocations'];
  totalBudget: number;
  emergencyReservePercent: number;
  eventStartTime: string;
  eventEndTime: string;
}): DeterministicAuditResult {
  const taskGraphIssues = validateTaskGraph(params.tasks);
  const scheduleConflicts = validateSchedule(
    params.activities,
    params.eventStartTime,
    params.eventEndTime
  );
  const budgetCheck = validateBudgetAllocations(
    params.budgetAllocations,
    params.totalBudget,
    params.emergencyReservePercent
  );

  const passed =
    taskGraphIssues.length === 0 &&
    scheduleConflicts.length === 0 &&
    budgetCheck.issues.length === 0;

  return {
    passed,
    scheduleConflicts,
    budgetIssues: budgetCheck.issues,
    taskGraphIssues,
    computedAllocatedBudget: budgetCheck.totalAllocated,
    computedTotalBudget: params.totalBudget,
    computedEmergencyReserve: budgetCheck.emergencyReserve,
  };
}

export function buildBudgetOptimizationProposal(
  categories: IBudgetCategoryItem[],
  totalBudget: number
) {
  const currentAllocated = categories.reduce((sum, c) => sum + c.allocated, 0);
  const overspendAmount = Math.round((currentAllocated - totalBudget) * 100) / 100;
  if (overspendAmount <= 0) {
    return null;
  }

  const overspendingCategories = [...categories]
    .sort((a, b) => b.allocated - a.allocated)
    .slice(0, 2)
    .map((c) => c.category);

  const flexiblePool = categories.filter((c) => c.flexible && c.allocated > 0);
  const totalFlexible = flexiblePool.reduce((sum, c) => sum + c.allocated, 0);

  if (totalFlexible < overspendAmount) {
    // Include non-reserve categories proportionally if flexible alone isn't enough
    const adjustable = categories.filter(
      (c) => c.category !== 'Emergency reserve' && c.allocated > 0
    );
    const totalAdjustable = adjustable.reduce((sum, c) => sum + c.allocated, 0);
    const ratio =
      totalAdjustable > 0 ? Math.max(0, (totalAdjustable - overspendAmount) / totalAdjustable) : 1;

    return {
      overspendingCategories,
      overspendAmount,
      proposedAllocations: adjustable.map((c) => {
        const proposedAllocated = Math.floor(c.allocated * ratio);
        return {
          category: c.category,
          currentAllocated: c.allocated,
          proposedAllocated,
          rationale: `Proportional ${Math.round((1 - ratio) * 100)}% reduction to eliminate ${overspendAmount} total overspend.`,
        };
      }),
      summary: `Reduced discretionary and operational categories proportionally to bring total allocation under ${totalBudget}.`,
      createdAt: new Date(),
    };
  }

  const ratio = (totalFlexible - overspendAmount) / totalFlexible;
  return {
    overspendingCategories,
    overspendAmount,
    proposedAllocations: flexiblePool.map((c) => {
      const proposedAllocated = Math.floor(c.allocated * ratio);
      return {
        category: c.category,
        currentAllocated: c.allocated,
        proposedAllocated,
        rationale: `Flexible category scaled by ${Math.round((1 - ratio) * 100)}% to preserve core venue and emergency reserve.`,
      };
    }),
    summary: `Rebalanced flexible categories by ${Math.round((1 - ratio) * 100)}% to resolve ${overspendAmount} overspend without reducing Emergency reserve.`,
    createdAt: new Date(),
  };
}
