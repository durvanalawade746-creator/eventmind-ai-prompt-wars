import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { BarComparisonChart, PieChart } from '../components/charts/Charts';
import { EmptyState } from '../components/ui/StateViews';
import { formatCurrency, uid } from '../utils/formatters';

export const BUDGET_CATEGORIES = [
  'Venue',
  'Food and Catering',
  'Decoration',
  'Entertainment',
  'Photography',
  'Transportation',
  'Marketing',
  'Miscellaneous',
  'Emergency Reserve',
];

function normalizeCategory(cat) {
  if (cat === 'Catering') return 'Food and Catering';
  if (cat === 'Decor') return 'Decoration';
  if (cat === 'Production & AV' || cat === 'Operations') return 'Entertainment';
  if (cat === 'Contingency') return 'Emergency Reserve';
  return BUDGET_CATEGORIES.includes(cat) ? cat : 'Miscellaneous';
}

export function BudgetPage() {
  const {
    activeEvent,
    updateEvent,
    setActivePage,
    resetDemoData,
    runAutoRevise,
    showToast,
  } = useEvents();

  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState({
    category: 'Miscellaneous',
    item: '',
    estimated: 5000,
    actual: 0,
    status: 'Estimated',
  });

  const currency = 'INR';
  const items = activeEvent?.budgetItems || [];
  const totalBudget = Math.max(0, Number(activeEvent?.budget) || 0);
  const guests = Math.max(1, Number(activeEvent?.guests) || 1);

  const totalEstimated = items.reduce((s, i) => s + (Number(i.estimated) || 0), 0);
  const totalActual = items.reduce((s, i) => s + (Number(i.actual) || 0), 0);
  const remainingEstimated = totalBudget - totalEstimated;
  const remainingActual = totalBudget - totalActual;
  const isOverBudget = totalEstimated > totalBudget;
  const isActualOverBudget = totalActual > totalBudget;

  const estimatedPerGuest = Math.round(totalEstimated / guests);
  const capPerGuest = Math.round(totalBudget / guests);

  // Aggregate by the 9 standard categories for Pie Chart & Category Allocator
  const categorySummary = useMemo(() => {
    const map = Object.fromEntries(
      BUDGET_CATEGORIES.map((cat) => [cat, { category: cat, estimated: 0, actual: 0 }])
    );
    items.forEach((item) => {
      const key = normalizeCategory(item.category);
      map[key].estimated += Number(item.estimated) || 0;
      map[key].actual += Number(item.actual) || 0;
    });
    return BUDGET_CATEGORIES.map((cat) => map[cat]);
  }, [items]);

  const emergencyReserveAmt =
    categorySummary.find((c) => c.category === 'Emergency Reserve')?.estimated || 0;
  const reservePct = totalBudget > 0 ? Math.round((emergencyReserveAmt / totalBudget) * 100) : 0;

  const pieData = categorySummary.map((c) => ({
    label: c.category,
    value: c.estimated,
  }));

  // Optimization suggestions driven strictly by actual current numbers
  const suggestions = useMemo(() => {
    const list = [];
    if (isOverBudget) {
      list.push({
        type: 'critical',
        text: `Reduce estimated allocations by ${formatCurrency(Math.abs(remainingEstimated), currency)} or click "Auto-Balance to Cap" to eliminate the budget overrun.`,
      });
    }
    if (reservePct < 5) {
      list.push({
        type: 'warning',
        text: `Emergency Reserve is ${reservePct}% (${formatCurrency(emergencyReserveAmt, currency)}). Increase it to at least 8% (${formatCurrency(Math.round(totalBudget * 0.08), currency)}) to protect against surprise costs.`,
      });
    }
    const foodAmt = categorySummary.find((c) => c.category === 'Food and Catering')?.estimated || 0;
    const foodPerGuest = Math.round(foodAmt / guests);
    if (foodAmt > 0 && foodPerGuest < 150) {
      list.push({
        type: 'info',
        text: `Food & Catering averages ${formatCurrency(foodPerGuest, currency)}/guest across ${guests} guests. Consider streamlined buffet counters or snack boxes to preserve quality.`,
      });
    }
    const entAmt = categorySummary.find((c) => c.category === 'Entertainment')?.estimated || 0;
    if (totalBudget > 0 && entAmt / totalBudget > 0.35) {
      list.push({
        type: 'info',
        text: `Entertainment takes ${Math.round((entAmt / totalBudget) * 100)}% of your total budget. Bundling sound & lighting packages can free funds for catering or reserve.`,
      });
    }
    if (!isOverBudget && remainingEstimated > totalBudget * 0.05) {
      list.push({
        type: 'success',
        text: `You have ${formatCurrency(remainingEstimated, currency)} unallocated. Consider moving part of it into Emergency Reserve or Photography.`,
      });
    }
    if (list.length === 0) {
      list.push({
        type: 'success',
        text: `Balanced allocation: ${formatCurrency(totalEstimated, currency)} estimated across 9 categories with ${reservePct}% Emergency Reserve protected.`,
      });
    }
    return list;
  }, [
    isOverBudget,
    remainingEstimated,
    reservePct,
    emergencyReserveAmt,
    totalBudget,
    categorySummary,
    guests,
    totalEstimated,
  ]);

  if (!activeEvent) {
    return (
      <EmptyState
        title="No Budget Data Available"
        description="Create an event or restore demo events to manage Indian Rupee (₹) budgets and allocations."
        onCreate={() => setActivePage('create')}
        onRestoreDemo={resetDemoData}
      />
    );
  }

  const handleBudgetCapChange = (val) => {
    updateEvent(activeEvent.id, { budget: Math.max(500, Number(val) || 0) });
  };

  // Interactive category slider/input: updates the primary line item for that category (or creates one)
  const handleCategoryAmountChange = (categoryName, newEstimated) => {
    const val = Math.max(0, Number(newEstimated) || 0);
    updateEvent(activeEvent.id, (ev) => {
      const currentItems = ev.budgetItems || [];
      const matchingIndices = currentItems
        .map((item, idx) => (normalizeCategory(item.category) === categoryName ? idx : -1))
        .filter((idx) => idx !== -1);

      if (matchingIndices.length === 0) {
        return {
          ...ev,
          budgetItems: [
            ...currentItems,
            {
              id: uid('bud'),
              category: categoryName,
              item: `Estimated ${categoryName}`,
              estimated: val,
              actual: 0,
              vendor:
                categoryName === 'Emergency Reserve'
                  ? 'Internal Reserve'
                  : 'Estimate Only (No Vendor Quote)',
              status: categoryName === 'Emergency Reserve' ? 'Confirmed' : 'Estimated',
            },
          ],
        };
      }

      // Adjust first matching item by the delta so multi-item categories still sum accurately
      const currentCatSum = matchingIndices.reduce(
        (s, idx) => s + (Number(currentItems[idx].estimated) || 0),
        0
      );
      const delta = val - currentCatSum;
      const targetIdx = matchingIndices[0];

      const updated = currentItems.map((item, idx) => {
        if (idx !== targetIdx) return item;
        return {
          ...item,
          category: categoryName,
          estimated: Math.max(0, (Number(item.estimated) || 0) + delta),
        };
      });

      return { ...ev, budgetItems: updated };
    });
  };

  const handleFieldChange = (id, field, value) => {
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      budgetItems: (ev.budgetItems || []).map((b) =>
        b.id === id
          ? {
              ...b,
              [field]:
                field === 'estimated' || field === 'actual'
                  ? Math.max(0, Number(value) || 0)
                  : value,
            }
          : b
      ),
    }));
  };

  const handleAddItem = (e) => {
    e.preventDefault();
    if (!newItem.item.trim()) return;
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      budgetItems: [
        ...(ev.budgetItems || []),
        {
          ...newItem,
          id: uid('bud'),
          estimated: Math.max(0, Number(newItem.estimated) || 0),
          actual: Math.max(0, Number(newItem.actual) || 0),
          vendor: 'Estimate Only (No Vendor Quote)',
        },
      ],
    }));
    setNewItem({
      category: 'Miscellaneous',
      item: '',
      estimated: 5000,
      actual: 0,
      status: 'Estimated',
    });
    setShowAdd(false);
    showToast('Budget estimate line added.');
  };

  const handleDeleteItem = (id) => {
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      budgetItems: (ev.budgetItems || []).filter((b) => b.id !== id),
    }));
    showToast('Line item removed.', 'info');
  };

  const overallEstPct = totalBudget > 0 ? Math.min(100, Math.round((totalEstimated / totalBudget) * 100)) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 uppercase tracking-wider">
              <Wallet className="w-4 h-4" /> Intelligent Budget Management
            </span>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
              AI-Estimated Figures (Not Vendor Quotations)
            </span>
          </div>
          <h2 className="font-display text-2xl font-bold text-white">{activeEvent.title}</h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-cyan-400" />
            Calculated for <strong>{guests} guests</strong> · All edits recalculate charts &amp;
            validation instantly.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => runAutoRevise(activeEvent.id)}
            className="btn-secondary text-xs sm:text-sm"
          >
            <RefreshCw className="w-4 h-4 text-cyan-300" />
            Auto-Balance to ₹ Cap
          </button>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="btn-primary text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            Add Expense Item
          </button>
        </div>
      </div>

      {/* Explicit Overspending Validation Warnings */}
      {isOverBudget && (
        <div className="rounded-2xl border border-rose-500/50 bg-rose-500/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 text-sm text-rose-100">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-rose-300">Overspending Validation Warning:</strong> Sum of
              allocated estimates ({formatCurrency(totalEstimated, currency)}) exceeds your total
              budget ({formatCurrency(totalBudget, currency)}) by{' '}
              <strong className="font-mono">
                {formatCurrency(Math.abs(remainingEstimated), currency)}
              </strong>
              .
            </div>
          </div>
          <button
            onClick={() => runAutoRevise(activeEvent.id)}
            className="btn-secondary !py-1.5 text-xs shrink-0 border-rose-400/40 text-rose-200"
          >
            Rebalance Now
          </button>
        </div>
      )}

      {isActualOverBudget && (
        <div className="rounded-2xl border border-amber-500/50 bg-amber-500/15 p-4 flex items-center gap-3 text-sm text-amber-100">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
          <span>
            <strong>Actual Spend Alert:</strong> Recorded actual expenses (
            {formatCurrency(totalActual, currency)}) have exceeded your total budget by{' '}
            {formatCurrency(totalActual - totalBudget, currency)}.
          </span>
        </div>
      )}

      {/* 5 Key Financial KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="glass-card rounded-2xl p-4">
          <label className="block text-xs text-slate-400 mb-1">Total Available Budget (₹)</label>
          <input
            type="number"
            min="500"
            step="500"
            value={totalBudget}
            onChange={(e) => handleBudgetCapChange(e.target.value)}
            className="glass-input font-display text-lg font-bold text-white !py-1.5"
          />
          <div className="text-[11px] text-slate-400 mt-1">
            Cap/guest: {formatCurrency(capPerGuest, currency)}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-400 mb-1">Estimated Expenditure</div>
          <div
            className={`font-display text-2xl font-bold ${
              isOverBudget ? 'text-rose-400' : 'text-white'
            }`}
          >
            {formatCurrency(totalEstimated, currency)}
          </div>
          <div className="w-full h-1.5 rounded-full bg-navy-950 mt-2 overflow-hidden">
            <div
              className={`h-full transition-all ${
                isOverBudget ? 'bg-rose-500' : 'bg-gradient-to-r from-violet-500 to-cyan-400'
              }`}
              style={{ width: `${overallEstPct}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {totalBudget > 0 ? Math.round((totalEstimated / totalBudget) * 100) : 0}% of cap (Est.)
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-400 mb-1">Remaining Balance</div>
          <div
            className={`font-display text-2xl font-bold ${
              remainingEstimated < 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {remainingEstimated >= 0
              ? formatCurrency(remainingEstimated, currency)
              : `-${formatCurrency(Math.abs(remainingEstimated), currency)}`}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Cash left after actuals: {formatCurrency(remainingActual, currency)}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-400 mb-1">Cost Per Guest (Est.)</div>
          <div className="font-display text-2xl font-bold text-cyan-300">
            {formatCurrency(estimatedPerGuest, currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Across {guests} guests</div>
        </div>

        <div className="glass-card rounded-2xl p-4">
          <div className="text-xs text-slate-400 mb-1">Emergency Reserve</div>
          <div
            className={`font-display text-2xl font-bold ${
              reservePct < 5 ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {formatCurrency(emergencyReserveAmt, currency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {reservePct}% of cap {reservePct < 5 ? '(Below 5% min)' : '(Protected)'}
          </div>
        </div>
      </div>

      {/* Charts: Dynamic Pie Chart + Actual vs Estimated Bar Chart */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-white">
              Dynamic Category Pie Chart
            </h3>
            <span className="text-xs text-slate-400">9 Categories · INR (₹)</span>
          </div>
          <PieChart data={pieData} currency={currency} />
        </div>

        <div className="lg:col-span-6 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-white">
              Actual vs. Estimated Expenses
            </h3>
            <span className="text-xs font-mono text-cyan-300">
              {formatCurrency(totalActual, currency)} / {formatCurrency(totalEstimated, currency)}
            </span>
          </div>
          <BarComparisonChart
            items={categorySummary.filter((c) => c.estimated > 0 || c.actual > 0)}
            currency={currency}
          />
        </div>
      </div>

      {/* Interactive 9-Category Allocator */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-bold text-lg text-white">
              Interactive Category-Wise Budget Allocation
            </h3>
            <p className="text-xs text-slate-400">
              Drag sliders or edit exact ₹ amounts. Sums exceeding your cap trigger immediate
              validation warnings.
            </p>
          </div>
          <span
            className={`text-xs font-mono px-3 py-1 rounded-full border ${
              isOverBudget
                ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
            }`}
          >
            Allocated: {formatCurrency(totalEstimated, currency)} /{' '}
            {formatCurrency(totalBudget, currency)}
          </span>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categorySummary.map((cat) => {
            const sharePct =
              totalBudget > 0 ? Math.round((cat.estimated / totalBudget) * 100) : 0;
            const actualPct =
              cat.estimated > 0 ? Math.min(100, Math.round((cat.actual / cat.estimated) * 100)) : 0;
            const catOverspent = cat.actual > cat.estimated && cat.estimated > 0;

            return (
              <div
                key={cat.category}
                className="p-4 rounded-xl bg-navy-950/75 border border-white/10 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-xs sm:text-sm text-white truncate">
                    {cat.category}
                  </span>
                  <span className="text-[11px] font-mono text-cyan-300 shrink-0">
                    {sharePct}% of cap
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-400">₹</span>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    value={cat.estimated}
                    onChange={(e) => handleCategoryAmountChange(cat.category, e.target.value)}
                    className="glass-input !py-1.5 !px-2.5 text-xs font-mono"
                    aria-label={`${cat.category} estimated amount`}
                  />
                </div>

                <input
                  type="range"
                  min="0"
                  max={Math.max(10000, totalBudget)}
                  step="500"
                  value={Math.min(cat.estimated, Math.max(10000, totalBudget))}
                  onChange={(e) => handleCategoryAmountChange(cat.category, e.target.value)}
                  className="w-full accent-cyan-400 cursor-pointer"
                  aria-label={`${cat.category} slider`}
                />

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span>Actual vs Est.</span>
                    <span className={catOverspent ? 'text-rose-400 font-semibold' : 'text-slate-300'}>
                      {formatCurrency(cat.actual, currency)} ({actualPct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        catOverspent ? 'bg-rose-500' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${actualPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Budget Optimization Suggestions */}
      <div className="glass-card rounded-2xl p-6 space-y-3">
        <h3 className="font-display font-bold text-white flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-amber-300" />
          Budget Optimization Suggestions
        </h3>
        <div className="grid md:grid-cols-2 gap-3">
          {suggestions.map((s, idx) => (
            <div
              key={idx}
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                s.type === 'critical'
                  ? 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                  : s.type === 'warning'
                    ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                    : s.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                      : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-100'
              }`}
            >
              {s.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{s.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Add Line Item Form */}
      {showAdd && (
        <form
          onSubmit={handleAddItem}
          className="glass-card rounded-2xl p-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-3 border-cyan-400/30"
        >
          <select
            value={newItem.category}
            onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
            className="glass-input"
          >
            {BUDGET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Expense description *"
            value={newItem.item}
            onChange={(e) => setNewItem({ ...newItem, item: e.target.value })}
            className="glass-input lg:col-span-2"
            required
          />
          <input
            type="number"
            min="0"
            placeholder="Estimated (₹)"
            value={newItem.estimated}
            onChange={(e) => setNewItem({ ...newItem, estimated: e.target.value })}
            className="glass-input font-mono"
          />
          <input
            type="number"
            min="0"
            placeholder="Actual Paid (₹)"
            value={newItem.actual}
            onChange={(e) => setNewItem({ ...newItem, actual: e.target.value })}
            className="glass-input font-mono"
          />
          <div className="sm:col-span-2 lg:col-span-5 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Add Estimate Item
            </button>
          </div>
        </form>
      )}

      {/* Detailed Editable Ledger */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <h3 className="font-display font-bold text-sm text-white">
            Detailed Budget Ledger (Estimated vs. Actual)
          </h3>
          <span className="text-[11px] text-slate-400">
            Estimates are AI-calculated; enter actual invoices as you book vendors.
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-navy-950/90 text-slate-400 uppercase text-[11px] tracking-wider border-b border-white/10">
              <tr>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Estimated (₹)</th>
                <th className="py-3 px-4">Actual Spent (₹)</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {items.map((row) => {
                const rowOverspent =
                  Number(row.actual) > Number(row.estimated) && Number(row.estimated) > 0;
                return (
                  <tr
                    key={row.id}
                    className={`hover:bg-white/[0.02] ${rowOverspent ? 'bg-rose-950/20' : ''}`}
                  >
                    <td className="py-3 px-4 min-w-[170px]">
                      <select
                        value={normalizeCategory(row.category)}
                        onChange={(e) => handleFieldChange(row.id, 'category', e.target.value)}
                        className="glass-input !py-1.5 !px-2.5 text-xs"
                      >
                        {BUDGET_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 min-w-[220px]">
                      <input
                        type="text"
                        value={row.item}
                        onChange={(e) => handleFieldChange(row.id, 'item', e.target.value)}
                        className="glass-input !py-1.5 !px-2.5 text-xs"
                      />
                    </td>
                    <td className="py-3 px-4 min-w-[130px]">
                      <input
                        type="number"
                        min="0"
                        value={row.estimated}
                        onChange={(e) => handleFieldChange(row.id, 'estimated', e.target.value)}
                        className="glass-input !py-1.5 !px-2.5 text-xs font-mono"
                      />
                    </td>
                    <td className="py-3 px-4 min-w-[130px]">
                      <input
                        type="number"
                        min="0"
                        value={row.actual}
                        onChange={(e) => handleFieldChange(row.id, 'actual', e.target.value)}
                        className={`glass-input !py-1.5 !px-2.5 text-xs font-mono ${
                          rowOverspent ? 'border-rose-500/60 text-rose-300' : ''
                        }`}
                      />
                    </td>
                    <td className="py-3 px-4 min-w-[130px]">
                      <select
                        value={row.status}
                        onChange={(e) => handleFieldChange(row.id, 'status', e.target.value)}
                        className="glass-input !py-1.5 !px-2.5 text-xs"
                      >
                        <option value="Estimated">Estimated</option>
                        <option value="Quoted">Vendor Quoted</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Paid">Paid</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDeleteItem(row.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                        title="Delete item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
