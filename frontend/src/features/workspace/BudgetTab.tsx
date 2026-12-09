import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Plus, Sliders, Check, X, AlertCircle } from 'lucide-react';
import { apiRequest, ApiError } from '../../services/api';
import { BudgetCategoryItem, BudgetDoc, EventItem } from '../../types';
import { MetricCard } from '../../components/ui/MetricCard';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { formatCurrency, formatDateShort } from '../../utils/format';

export function BudgetTab({ event }: { event: EventItem }) {
  const queryClient = useQueryClient();
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Venue');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseNotes, setExpenseNotes] = useState('');
  const [editingCategories, setEditingCategories] = useState<BudgetCategoryItem[] | null>(null);
  const [targetTotalInput, setTargetTotalInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const budgetQuery = useQuery({
    queryKey: ['event', event._id, 'budget'],
    queryFn: () => apiRequest<{ budget: BudgetDoc }>(`/api/events/${event._id}/budget`),
  });

  const expenseMutation = useMutation({
    mutationFn: () =>
      apiRequest(`/api/events/${event._id}/expenses`, {
        method: 'POST',
        body: JSON.stringify({
          title: expenseTitle,
          category: expenseCategory,
          amount: Number(expenseAmount),
          priceSource: 'user_provided',
          notes: expenseNotes,
        }),
      }),
    onSuccess: () => {
      setExpenseTitle('');
      setExpenseAmount('');
      setExpenseNotes('');
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Failed to log expense'),
  });

  const updateBudgetMutation = useMutation({
    mutationFn: (categories: BudgetCategoryItem[]) =>
      apiRequest(`/api/events/${event._id}/budget`, {
        method: 'PATCH',
        body: JSON.stringify({ categories }),
      }),
    onSuccess: () => {
      setEditingCategories(null);
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
    },
    onError: (err) =>
      setErrorMsg(err instanceof ApiError ? err.message : 'Budget validation failed'),
  });

  const optimizeMutation = useMutation({
    mutationFn: (payload: {
      action: 'propose' | 'approve' | 'reject';
      targetTotalBudget?: number;
    }) =>
      apiRequest(`/api/events/${event._id}/budget/optimize`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setErrorMsg(null);
      queryClient.invalidateQueries({ queryKey: ['event', event._id] });
    },
    onError: (err) => setErrorMsg(err instanceof ApiError ? err.message : 'Optimization failed'),
  });

  const budget = budgetQuery.data?.budget;
  if (!budget) {
    return <div className="text-xs text-[#9299A4]">Loading financial ledger...</div>;
  }

  const remaining = budget.totalBudget - budget.actualExpenses;
  const unallocated = budget.totalBudget - budget.allocatedBudget;

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-center gap-2 rounded border border-[#EF7777]/30 bg-[#EF7777]/10 p-3 text-xs text-[#EF7777]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Top Financial KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Total Budget"
          value={formatCurrency(budget.totalBudget, budget.currency)}
        />
        <MetricCard
          label="Allocated"
          value={formatCurrency(budget.allocatedBudget, budget.currency)}
          tone={budget.allocatedBudget > budget.totalBudget ? 'danger' : 'accent'}
          subtext={`Unallocated: ${formatCurrency(unallocated, budget.currency)}`}
        />
        <MetricCard
          label="Estimated Expenses"
          value={formatCurrency(budget.estimatedExpenses, budget.currency)}
        />
        <MetricCard
          label="Actual Expenses"
          value={formatCurrency(budget.actualExpenses, budget.currency)}
          tone={budget.actualExpenses > budget.totalBudget ? 'danger' : 'success'}
        />
        <MetricCard
          label="Remaining Cash"
          value={formatCurrency(remaining, budget.currency)}
          subtext={`Emergency reserve: ${formatCurrency(budget.emergencyReserve, budget.currency)}`}
        />
      </div>

      {/* Pending Optimization Approval Banner */}
      {budget.pendingOptimization && (
        <div className="rounded-md border border-[#E6B85C]/40 bg-[#E6B85C]/10 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-[#E6B85C]">
                Budget Optimization Proposal (Requires Approval)
              </div>
              <p className="mt-1 text-[#F5F5F5]">{budget.pendingOptimization.summary}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => optimizeMutation.mutate({ action: 'approve' })}
                className="inline-flex items-center gap-1 rounded bg-[#55C995] px-3 py-1.5 font-semibold text-[#08090B]"
              >
                <Check className="h-3.5 w-3.5" />
                Approve &amp; Apply
              </button>
              <button
                type="button"
                onClick={() => optimizeMutation.mutate({ action: 'reject' })}
                className="inline-flex items-center gap-1 rounded border border-[#252A32] bg-[#13161B] px-3 py-1.5 text-[#9299A4]"
              >
                <X className="h-3.5 w-3.5" />
                Dismiss
              </button>
            </div>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {budget.pendingOptimization.proposedAllocations.map((p) => (
              <div key={p.category} className="rounded border border-[#252A32] bg-[#13161B] p-2.5">
                <div className="font-medium text-[#F5F5F5]">{p.category}</div>
                <div className="mt-1 font-mono text-[11px] text-[#9299A4]">
                  {formatCurrency(p.currentAllocated, budget.currency)} →{' '}
                  <span className="text-[#55C995]">
                    {formatCurrency(p.proposedAllocated, budget.currency)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chart + Optimizer Controls */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-md border border-[#252A32] bg-[#13161B] p-4 lg:col-span-2">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#9299A4]">
            Allocated vs Actual by Category
          </h3>
          <div className="h-72" role="region" aria-label="Allocated versus actual budget bar chart">
            <p className="sr-only">
              Total allocated: {formatCurrency(budget.allocatedBudget, budget.currency)}; actual
              expenses: {formatCurrency(budget.actualExpenses, budget.currency)}.
            </p>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budget.categories}>
                <CartesianGrid strokeDasharray="3 3" stroke="#252A32" />
                <XAxis
                  dataKey="category"
                  stroke="#9299A4"
                  fontSize={10}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={60}
                />
                <YAxis stroke="#9299A4" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#13161B',
                    borderColor: '#252A32',
                    fontSize: '12px',
                    color: '#F5F5F5',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="allocated" name="Allocated" fill="#8AA4FF" radius={[2, 2, 0, 0]} />
                <Bar dataKey="actual" name="Actual" fill="#55C995" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Log Expense & Optimizer */}
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              expenseMutation.mutate();
            }}
            className="space-y-3 rounded-md border border-[#252A32] bg-[#13161B] p-4 text-xs"
          >
            <h3 className="font-semibold text-[#F5F5F5]">Log Actual Expense</h3>
            <input
              aria-label="Expense item title"
              required
              placeholder="Expense item title"
              value={expenseTitle}
              onChange={(e) => setExpenseTitle(e.target.value)}
              className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Expense category"
                value={expenseCategory}
                onChange={(e) => setExpenseCategory(e.target.value)}
                className="rounded border border-[#252A32] bg-[#08090B] px-2 py-2"
              >
                {budget.categories.map((c) => (
                  <option key={c.category} value={c.category}>
                    {c.category}
                  </option>
                ))}
              </select>
              <input
                aria-label="Expense amount"
                type="number"
                required
                min={0}
                placeholder="Amount"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                className="rounded border border-[#252A32] bg-[#08090B] px-3 py-2 font-mono"
              />
            </div>
            <input
              aria-label="Expense reference notes"
              placeholder="Invoice / vendor reference (optional)"
              value={expenseNotes}
              onChange={(e) => setExpenseNotes(e.target.value)}
              className="w-full rounded border border-[#252A32] bg-[#08090B] px-3 py-2"
            />
            <button
              type="submit"
              disabled={expenseMutation.isPending}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#8AA4FF] py-2 font-semibold text-[#08090B]"
            >
              <Plus className="h-3.5 w-3.5" />
              Record Expense
            </button>
          </form>

          <div className="space-y-2.5 rounded-md border border-[#252A32] bg-[#13161B] p-4 text-xs">
            <h3 className="font-semibold text-[#F5F5F5]">Budget Optimizer</h3>
            <p className="text-[11px] text-[#9299A4]">
              Test a tightened budget ceiling and generate an approval-gated rebalancing proposal.
            </p>
            <div className="flex gap-2">
              <input
                aria-label="Target total budget for optimization"
                type="number"
                placeholder={`Target <= ${budget.totalBudget}`}
                value={targetTotalInput}
                onChange={(e) => setTargetTotalInput(e.target.value)}
                className="w-full rounded border border-[#252A32] bg-[#08090B] px-2.5 py-1.5 font-mono"
              />
              <button
                type="button"
                onClick={() =>
                  optimizeMutation.mutate({
                    action: 'propose',
                    targetTotalBudget: targetTotalInput ? Number(targetTotalInput) : undefined,
                  })
                }
                className="inline-flex shrink-0 items-center gap-1 rounded border border-[#252A32] bg-[#191D23] px-3 py-1.5 font-medium text-[#F5F5F5] hover:border-[#8AA4FF]"
              >
                <Sliders className="h-3.5 w-3.5 text-[#8AA4FF]" />
                Optimize
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Category Table */}
      <div className="rounded-md border border-[#252A32] bg-[#13161B]">
        <div className="flex items-center justify-between border-b border-[#252A32] px-4 py-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9299A4]">
            Category Breakdown &amp; Price Provenance
          </h3>
          {editingCategories ? (
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => updateBudgetMutation.mutate(editingCategories)}
                className="rounded bg-[#55C995] px-3 py-1 font-semibold text-[#08090B]"
              >
                Save Allocations
              </button>
              <button
                type="button"
                onClick={() => setEditingCategories(null)}
                className="rounded border border-[#252A32] px-3 py-1 text-[#9299A4]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditingCategories(budget.categories.map((c) => ({ ...c })))}
              className="text-xs text-[#8AA4FF] hover:underline"
            >
              Edit Allocations
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#252A32] bg-[#0D0F12] text-[11px] uppercase text-[#8D96A5]">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Category
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Allocated
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Estimated
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Actual
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Source
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Notes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#252A32]">
              {(editingCategories || budget.categories).map((cat, idx) => (
                <tr key={cat.category}>
                  <td className="px-4 py-2.5 font-medium text-[#F5F5F5]">{cat.category}</td>
                  <td className="px-4 py-2.5 font-mono">
                    {editingCategories ? (
                      <input
                        type="number"
                        min={0}
                        value={cat.allocated}
                        onChange={(e) => {
                          const next = [...editingCategories];
                          next[idx] = {
                            ...next[idx],
                            allocated: Number(e.target.value),
                            priceSource: 'user_provided',
                          };
                          setEditingCategories(next);
                        }}
                        className="w-28 rounded border border-[#252A32] bg-[#08090B] px-2 py-1"
                      />
                    ) : (
                      formatCurrency(cat.allocated, budget.currency)
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#9299A4]">
                    {formatCurrency(cat.estimated, budget.currency)}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#55C995]">
                    {formatCurrency(cat.actual, budget.currency)}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge
                      label={cat.priceSource.replace(/_/g, ' ')}
                      tone={cat.priceSource === 'user_provided' ? 'success' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-[#9299A4]">{cat.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expense History */}
      {budget.expenses.length > 0 && (
        <div className="rounded-md border border-[#252A32] bg-[#13161B] p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#9299A4]">
            Logged Expenses ({budget.expenses.length})
          </h3>
          <div className="space-y-2 text-xs">
            {budget.expenses.map((exp) => (
              <div
                key={exp.id}
                className="flex items-center justify-between rounded border border-[#252A32] bg-[#191D23]/60 px-3 py-2"
              >
                <div>
                  <span className="font-medium text-[#F5F5F5]">{exp.title}</span>
                  <span className="ml-2 text-[#8D96A5]">({exp.category})</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-[#8D96A5]">{formatDateShort(exp.date)}</span>
                  <span className="font-mono text-[#F5F5F5]">
                    {formatCurrency(exp.amount, budget.currency)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
