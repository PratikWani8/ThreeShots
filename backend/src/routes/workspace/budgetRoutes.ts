import { Router, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { EventScopedRequest } from '../../middleware/eventOwnership.js';
import { Budget } from '../../models/Budget.js';
import {
  addExpenseSchema,
  budgetOptimizeSchema,
  budgetUpdateSchema,
} from '../../validators/schemas.js';
import { buildBudgetOptimizationProposal } from '../../orchestration/deterministicValidator.js';
import { emitEventUpdate } from '../../sockets/socketServer.js';
import { logActivity } from '../../utils/activityLogger.js';

const router = Router({ mergeParams: true });

router.get('/budget', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const budget = await Budget.findOne({ eventId: req.eventDoc!._id }).lean();
    if (!budget) {
      res.status(404).json({ error: 'Budget not found' });
      return;
    }
    res.json({ budget });
  } catch (err) {
    next(err);
  }
});

router.patch('/budget', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const data = budgetUpdateSchema.parse(req.body);
    const event = req.eventDoc!;
    const budget = await Budget.findOne({ eventId: event._id });
    if (!budget) {
      res.status(404).json({ error: 'Budget not found' });
      return;
    }

    if (data.totalBudget !== undefined) {
      if (!data.categories && budget.allocatedBudget > data.totalBudget + 0.01) {
        res.status(400).json({
          error: `New total budget (${data.totalBudget}) is below currently allocated total (${budget.allocatedBudget}). Run Budget Optimizer first.`,
        });
        return;
      }
      budget.totalBudget = data.totalBudget;
      event.budget = data.totalBudget;
      await event.save();
    }

    if (data.categories) {
      const nextAllocated = data.categories.reduce((s, c) => s + c.allocated, 0);
      if (nextAllocated > budget.totalBudget + 0.01) {
        res.status(400).json({
          error: `Allocated total (${nextAllocated}) exceeds total budget (${budget.totalBudget}). Use Budget Optimizer or reduce allocations.`,
        });
        return;
      }
      budget.categories = data.categories.map((c) => {
        const existing = budget.categories.find((ec) => ec.category === c.category);
        return {
          ...c,
          actual: existing ? existing.actual : c.actual,
        };
      });
      budget.allocatedBudget = Math.round(nextAllocated * 100) / 100;
      budget.estimatedExpenses =
        Math.round(budget.categories.reduce((s, c) => s + c.estimated, 0) * 100) / 100;
      const reserveCat = budget.categories.find((c) => c.category === 'Emergency reserve');
      budget.emergencyReserve = reserveCat?.allocated ?? 0;
    } else if (data.emergencyReserve !== undefined) {
      budget.emergencyReserve = data.emergencyReserve;
    }

    await budget.save();
    emitEventUpdate(event._id.toString(), 'budget:updated', { budget });
    res.json({ budget });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/budget/optimize',
  async (req: EventScopedRequest, res: Response, next: NextFunction) => {
    try {
      const event = req.eventDoc!;
      const budget = await Budget.findOne({ eventId: event._id });
      if (!budget) {
        res.status(404).json({ error: 'Budget not found' });
        return;
      }

      const { action, targetTotalBudget } = budgetOptimizeSchema.parse(req.body || {});

      if (action === 'approve') {
        if (!budget.pendingOptimization) {
          res.status(400).json({ error: 'No pending optimization proposal to approve' });
          return;
        }
        for (const prop of budget.pendingOptimization.proposedAllocations) {
          const cat = budget.categories.find((c) => c.category === prop.category);
          if (cat) {
            cat.allocated = prop.proposedAllocated;
            cat.estimated = Math.min(cat.estimated, prop.proposedAllocated);
            cat.notes = prop.rationale;
          }
        }
        budget.allocatedBudget = budget.categories.reduce((s, c) => s + c.allocated, 0);
        budget.estimatedExpenses = budget.categories.reduce((s, c) => s + c.estimated, 0);
        budget.pendingOptimization = null;
        await budget.save();

        emitEventUpdate(event._id.toString(), 'budget:updated', { budget });
        await logActivity({
          eventId: event._id,
          userId: req.user!.id,
          actor: req.user!.name,
          action: 'BUDGET_OPTIMIZATION_APPROVED',
          details: `Approved budget optimization proposal. New allocated total: ${budget.allocatedBudget}.`,
        });
        res.json({ budget, status: 'approved' });
        return;
      }

      if (action === 'reject') {
        budget.pendingOptimization = null;
        await budget.save();
        res.json({ budget, status: 'rejected' });
        return;
      }

      const effectiveTotal =
        typeof targetTotalBudget === 'number' ? targetTotalBudget : budget.totalBudget;
      const proposal = buildBudgetOptimizationProposal(budget.categories, effectiveTotal);
      if (!proposal) {
        res.json({
          budget,
          proposal: null,
          message: 'Current allocations are already within the total budget.',
        });
        return;
      }

      budget.pendingOptimization = proposal;
      await budget.save();
      res.json({ budget, proposal, requiresApproval: true });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/expenses', async (req: EventScopedRequest, res: Response, next: NextFunction) => {
  try {
    const data = addExpenseSchema.parse(req.body);
    const budget = await Budget.findOne({ eventId: req.eventDoc!._id });
    if (!budget) {
      res.status(404).json({ error: 'Budget not found' });
      return;
    }

    const expenseItem = {
      id: `exp_${crypto.randomBytes(4).toString('hex')}`,
      category: data.category,
      title: data.title,
      amount: data.amount,
      priceSource: data.priceSource,
      date: new Date(),
      notes: data.notes || '',
    };

    budget.expenses.push(expenseItem);
    const cat = budget.categories.find((c) => c.category === data.category);
    if (cat) {
      cat.actual = Math.round((cat.actual + data.amount) * 100) / 100;
    }
    budget.actualExpenses =
      Math.round(budget.expenses.reduce((s, e) => s + e.amount, 0) * 100) / 100;
    await budget.save();

    emitEventUpdate(req.eventDoc!._id.toString(), 'budget:updated', { budget });
    await logActivity({
      eventId: req.eventDoc!._id,
      userId: req.user!.id,
      actor: req.user!.name,
      action: 'EXPENSE_RECORDED',
      details: `Logged expense "${data.title}" (${data.amount} ${budget.currency}) under ${data.category}.`,
    });

    res.status(201).json({ budget, expense: expenseItem });
  } catch (err) {
    next(err);
  }
});

export default router;
