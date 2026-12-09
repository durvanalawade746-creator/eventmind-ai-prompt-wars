import React from 'react';
import {
  ArrowRight,
  Bot,
  Calendar,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  FileBarChart2,
  PlusCircle,
  ShieldAlert,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { BarComparisonChart, DonutChart, ReadinessGauge } from '../components/charts/Charts';
import { EmptyState } from '../components/ui/StateViews';
import { calculateEventReadiness } from '../services/readinessScorer';
import {
  daysUntil,
  detectScheduleConflicts,
  formatCurrency,
  formatDate,
  getEventTypeMeta,
} from '../utils/formatters';

export function DashboardPage() {
  const {
    events,
    activeEvent,
    setActiveEventId,
    setActivePage,
    deleteEvent,
    resetDemoData,
    settings,
  } = useEvents();

  if (!activeEvent || events.length === 0) {
    return (
      <EmptyState
        title="Your Event Command Center is Empty"
        description="Launch the 3-agent planner to generate a full schedule, budget, checklist, and risk audit, or load the pre-built hackathon demos."
        onCreate={() => setActivePage('create')}
        onRestoreDemo={resetDemoData}
      />
    );
  }

  const currency = activeEvent.currency || settings.currency;
  const budgetItems = activeEvent.budgetItems || [];
  const totalEstimated = budgetItems.reduce((s, i) => s + (Number(i.estimated) || 0), 0);
  const totalActual = budgetItems.reduce((s, i) => s + (Number(i.actual) || 0), 0);
  const checklist = activeEvent.checklist || [];
  const completedTasks = checklist.filter((t) => t.completed).length;
  const taskProgress = checklist.length ? Math.round((completedTasks / checklist.length) * 100) : 0;
  const openRisks = (activeEvent.risks || []).filter((r) => r.status === 'Open');
  const scheduleConflicts = detectScheduleConflicts(activeEvent.schedule || []);
  const daysLeft = daysUntil(activeEvent.date);
  const typeMeta = getEventTypeMeta(activeEvent.type);

  // Aggregate budget by category for DonutChart
  const categoryTotals = Object.values(
    budgetItems.reduce((acc, item) => {
      const key = item.category || 'Other';
      if (!acc[key]) acc[key] = { label: key, value: 0 };
      acc[key].value += Number(item.estimated) || 0;
      return acc;
    }, {})
  );

  return (
    <div className="space-y-6">
      {/* Hero Active Event Banner */}
      <div className="glass-card rounded-2xl p-6 relative overflow-hidden">
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-violet-600/15 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold bg-gradient-to-r ${typeMeta.accent} text-white`}
              >
                {typeMeta.label}
              </span>
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {activeEvent.approvalVerdict?.approved ? '3-Agent Approved' : 'Needs Review'}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {daysLeft >= 0 ? `T-${daysLeft} days` : 'Event completed'}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {activeEvent.title}
            </h2>
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-cyan-400" />
                {formatDate(activeEvent.date)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-violet-400" />
                {activeEvent.guests} Guests
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-emerald-400" />
                Cap: {formatCurrency(activeEvent.budget, currency)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button onClick={() => setActivePage('collaboration')} className="btn-secondary">
              <Bot className="w-4 h-4 text-violet-300" />
              Inspect Agent Room
            </button>
            <button onClick={() => setActivePage('reports')} className="btn-primary">
              <FileBarChart2 className="w-4 h-4" />
              Export Report
            </button>
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Budget Allocation</span>
            <Wallet className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="font-display text-2xl font-bold text-white">
            {formatCurrency(totalEstimated, currency)}
          </div>
          <div className="text-xs mt-1 text-slate-400">
            Actual spent:{' '}
            <span className="text-cyan-300 font-mono">{formatCurrency(totalActual, currency)}</span>
          </div>
        </div>

        <div className="glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Checklist Readiness</span>
            <CheckSquare className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="font-display text-2xl font-bold text-white">{taskProgress}%</div>
          <div className="w-full h-1.5 rounded-full bg-navy-950 mt-2 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-violet-500 to-emerald-400 transition-all"
              style={{ width: `${taskProgress}%` }}
            />
          </div>
          <div className="text-xs mt-1.5 text-slate-400">
            {completedTasks} of {checklist.length} tasks done
          </div>
        </div>

        <div className="glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Schedule Integrity</span>
            <CalendarClock className="w-4 h-4 text-violet-400" />
          </div>
          <div className="font-display text-2xl font-bold text-white">
            {(activeEvent.schedule || []).length} Blocks
          </div>
          <div
            className={`text-xs mt-1 ${
              scheduleConflicts.length > 0 ? 'text-rose-300' : 'text-emerald-300'
            }`}
          >
            {scheduleConflicts.length > 0
              ? `${scheduleConflicts.length} overlap(s) detected`
              : 'Zero time conflicts'}
          </div>
        </div>

        <div className="glass-card-hover rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Risk Audit Status</span>
            <ShieldAlert className="w-4 h-4 text-amber-400" />
          </div>
          <div className="font-display text-2xl font-bold text-white">
            {openRisks.length} Open
          </div>
          <div className="text-xs mt-1 text-slate-400">
            {(activeEvent.revisions || []).length} auto-revisions completed
          </div>
        </div>
      </div>

      {/* Charts + Gauge Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-display font-bold text-white">Budget Distribution</h3>
            <button
              onClick={() => setActivePage('budget')}
              className="text-xs text-cyan-300 hover:underline"
            >
              Edit Budget →
            </button>
          </div>
          <DonutChart data={categoryTotals} currency={currency} />
        </div>

        <div className="lg:col-span-4 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-display font-bold text-white">Estimated vs. Actual</h3>
            <span className="text-xs text-slate-400 font-mono">{currency}</span>
          </div>
          <BarComparisonChart items={budgetItems.slice(0, 6)} currency={currency} />
        </div>

        <div className="lg:col-span-3 glass-card rounded-2xl p-6 flex flex-col justify-between text-center">
          <div>
            <h3 className="font-display font-bold text-white mb-1">Audit Readiness</h3>
            <p className="text-xs text-slate-400 mb-4">Devil&apos;s Advocate Score</p>
            <ReadinessGauge score={calculateEventReadiness(activeEvent).totalScore} />
          </div>
          <div className="mt-4 pt-4 border-t border-white/10">
            <p className="text-xs text-slate-300 line-clamp-3 mb-3">
              {activeEvent.approvalVerdict?.summary}
            </p>
            <button
              onClick={() => setActivePage('risks')}
              className="btn-secondary w-full !py-2 text-xs"
            >
              Open Risk Center
            </button>
          </div>
        </div>
      </div>

      {/* Saved Events Switcher + Quick Schedule Preview */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-white">Saved Events ({events.length})</h3>
            <button
              onClick={() => setActivePage('create')}
              className="text-xs text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
            >
              <PlusCircle className="w-3.5 h-3.5" /> Add New
            </button>
          </div>
          <div className="space-y-3">
            {events.map((ev) => {
              const isSelected = ev.id === activeEvent.id;
              return (
                <div
                  key={ev.id}
                  className={`flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border transition ${
                    isSelected
                      ? 'bg-violet-600/15 border-violet-400/40'
                      : 'bg-navy-950/60 border-white/10 hover:border-white/20'
                  }`}
                >
                  <button
                    onClick={() => setActiveEventId(ev.id)}
                    className="text-left flex-1 min-w-[200px]"
                  >
                    <div className="font-semibold text-sm text-white">{ev.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {getEventTypeMeta(ev.type).label} · {formatDate(ev.date)} · {ev.guests} guests
                      · {formatCurrency(ev.budget, currency)}
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setActiveEventId(ev.id);
                        setActivePage('collaboration');
                      }}
                      className="btn-secondary !px-3 !py-1.5 text-xs"
                    >
                      Open
                    </button>
                    <button
                      onClick={() => deleteEvent(ev.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                      title="Delete event"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display font-bold text-white">Run-of-Show Snapshot</h3>
            <button
              onClick={() => setActivePage('schedule')}
              className="text-xs text-cyan-300 hover:underline inline-flex items-center gap-1"
            >
              Full Schedule <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-2.5">
            {(activeEvent.schedule || []).slice(0, 4).map((slot) => (
              <div
                key={slot.id}
                className="flex items-start gap-3 p-3 rounded-xl bg-navy-950/70 border border-white/5"
              >
                <span className="font-mono text-xs text-cyan-300 bg-cyan-500/10 px-2 py-1 rounded-md shrink-0">
                  {slot.startTime}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{slot.title}</div>
                  <div className="text-xs text-slate-400">
                    {slot.location} · {slot.owner}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
