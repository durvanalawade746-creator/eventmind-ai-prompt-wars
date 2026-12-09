import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { orchestrateEventPlan } from '../agents/orchestrator';
import { EmptyState } from '../components/ui/StateViews';
import { formatCurrency } from '../utils/formatters';

const AGENT_CONFIG = {
  mastermind: {
    name: 'Mastermind',
    role: 'Strategic Planner',
    avatarBg: 'from-violet-600 to-indigo-500',
    border: 'border-violet-500/40',
    text: 'text-violet-300',
    pill: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
    icon: Bot,
  },
  workhorse: {
    name: 'Workhorse',
    role: 'Execution Specialist',
    avatarBg: 'from-cyan-500 to-blue-600',
    border: 'border-cyan-500/40',
    text: 'text-cyan-300',
    pill: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    icon: Wrench,
  },
  advocate: {
    name: "Devil's Advocate",
    role: 'Independent Auditor',
    avatarBg: 'from-rose-500 to-amber-500',
    border: 'border-rose-500/40',
    text: 'text-rose-300',
    pill: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    icon: ShieldAlert,
  },
};

function StatusBadge({ status }) {
  const styles = {
    Thinking: 'bg-violet-500/20 text-violet-200 border-violet-400/40 animate-pulse',
    Working: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40 animate-pulse',
    Reviewing: 'bg-amber-500/20 text-amber-200 border-amber-400/40 animate-pulse',
    Approved: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
    Standby: 'bg-white/5 text-slate-400 border-white/10',
  };
  return (
    <span
      className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
        styles[status] || styles.Standby
      }`}
    >
      {status}
    </span>
  );
}

export function CollaborationRoomPage() {
  const {
    activeEvent,
    updateEvent,
    setActivePage,
    resetDemoData,
    runLiveAudit,
    runAutoRevise,
    settings,
    showToast,
  } = useEvents();

  const [isRunningLive, setIsRunningLive] = useState(false);
  const [liveState, setLiveState] = useState(null);
  const [jsonTab, setJsonTab] = useState(null); // 'mastermind' | 'workhorse' | 'advocate' | null

  useEffect(() => {
    setLiveState(null);
    setIsRunningLive(false);
    setJsonTab(null);
  }, [activeEvent?.id]);

  if (!activeEvent) {
    return (
      <EmptyState
        title="No Active Event in Collaboration Room"
        description="Create a new event or restore demo data to run the Mastermind, Workhorse, and Devil’s Advocate workflow."
        onCreate={() => setActivePage('create')}
        onRestoreDemo={resetDemoData}
      />
    );
  }

  const currency = activeEvent.currency || settings.currency;
  const logs = liveState?.logs || activeEvent.agentLogs || [];
  const revisions = liveState?.revisions || activeEvent.revisions || [];
  const revisionCount =
    liveState?.revisionCount ?? activeEvent.revisionCount ?? revisions.length ?? 0;
  const maxRevisions = liveState?.maxRevisions ?? activeEvent.maxRevisions ?? 3;
  const progress = isRunningLive ? liveState?.progress ?? 10 : 100;
  const phaseLabel = isRunningLive
    ? liveState?.phase || 'Initializing...'
    : activeEvent.approvalVerdict?.approved
      ? 'Approved & Certified'
      : 'Review Required';

  const statuses = isRunningLive
    ? liveState?.statuses || {
        mastermind: 'Thinking',
        workhorse: 'Standby',
        advocate: 'Standby',
      }
    : {
        mastermind: 'Approved',
        workhorse: 'Approved',
        advocate: activeEvent.approvalVerdict?.approved ? 'Approved' : 'Reviewing',
      };

  const agentOutputs = {
    mastermind: liveState?.mastermindJson || activeEvent.agentOutputs?.mastermind || null,
    workhorse: liveState?.workhorseJson || activeEvent.agentOutputs?.workhorse || null,
    advocate: liveState?.advocateJson || activeEvent.agentOutputs?.advocate || null,
  };

  const budgetTotal = (activeEvent.budgetItems || []).reduce(
    (s, b) => s + (Number(b.estimated) || 0),
    0
  );

  const handleRunCollaboration = async () => {
    setIsRunningLive(true);
    setLiveState({
      progress: 8,
      phase: 'Booting 3-Agent Pipeline...',
      revisionCount: 0,
      maxRevisions: 3,
      statuses: { mastermind: 'Thinking', workhorse: 'Standby', advocate: 'Standby' },
      logs: [],
      revisions: [],
    });

    try {
      const result = await orchestrateEventPlan(activeEvent, {
        maxRevisions: 3,
        delayMs: 420,
        onProgress: (snapshot) => {
          setLiveState(snapshot);
        },
      });
      updateEvent(activeEvent.id, result);
      showToast(
        `3-Agent Collaboration finished (${result.revisionCount} revision(s)) — ${result.approvalVerdict.auditStatus}!`
      );
    } catch (err) {
      showToast(err.message || 'Collaboration run failed.', 'error');
    } finally {
      setIsRunningLive(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 uppercase tracking-wider">
                <Sparkles className="w-3.5 h-3.5" />
                AI Agent Collaboration Room
              </span>
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                {activeEvent.engineSource || 'Deterministic Demo Agents (No External LLM API Called)'}
              </span>
            </div>
            <h2 className="font-display text-2xl font-bold text-white">{activeEvent.title}</h2>
            <p className="text-xs text-slate-400 mt-1">
              {activeEvent.guests} Guests · {activeEvent.venue || 'Venue TBD'} · Budget:{' '}
              {formatCurrency(budgetTotal, currency)} / {formatCurrency(activeEvent.budget, currency)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={handleRunCollaboration}
              disabled={isRunningLive}
              className="btn-primary text-xs sm:text-sm"
            >
              <Play className="w-4 h-4" />
              {isRunningLive ? 'Agents Collaborating...' : 'Re-Run 3-Agent Workflow'}
            </button>
            <button
              onClick={() => runLiveAudit(activeEvent.id)}
              disabled={isRunningLive}
              className="btn-secondary text-xs sm:text-sm border-rose-400/35 text-rose-200 hover:bg-rose-500/10"
            >
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              Audit Current Edits
            </button>
            <button
              onClick={() => runAutoRevise(activeEvent.id)}
              disabled={isRunningLive}
              className="btn-secondary text-xs sm:text-sm"
            >
              <RefreshCw className="w-4 h-4 text-cyan-300" />
              Auto-Revise
            </button>
          </div>
        </div>

        {/* Progress Indicator + Revision Counter + Final Approval Badge */}
        <div className="pt-4 border-t border-white/10 grid sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-6 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">
                Workflow Stage: <strong className="text-cyan-300">{phaseLabel}</strong>
              </span>
              <span className="font-mono text-slate-400">{progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-navy-950 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="sm:col-span-3 flex sm:justify-center">
            <div className="px-3.5 py-2 rounded-xl bg-navy-950/80 border border-white/10 text-xs flex items-center gap-2">
              <RefreshCw className={`w-3.5 h-3.5 text-amber-300 ${isRunningLive ? 'animate-spin' : ''}`} />
              <span className="text-slate-400">Revisions:</span>
              <span className="font-mono font-bold text-white">
                {revisionCount} / {maxRevisions}
              </span>
            </div>
          </div>

          <div className="sm:col-span-3 flex sm:justify-end">
            {activeEvent.approvalVerdict?.approved ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" />
                Final Approved ({activeEvent.approvalVerdict?.readinessScore || 95}%)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4" />
                Needs Revision
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Three Agent Cards with Avatars & Live Statuses */}
      <div className="grid md:grid-cols-3 gap-4">
        {Object.entries(AGENT_CONFIG).map(([key, cfg]) => {
          const Icon = cfg.icon;
          const status = statuses[key] || 'Standby';
          const hasJson = Boolean(agentOutputs[key]);
          return (
            <div
              key={key}
              className={`glass-card rounded-2xl p-5 border ${cfg.border} flex flex-col justify-between gap-4`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {/* Agent Avatar */}
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${cfg.avatarBg} flex items-center justify-center text-white shadow-lg shrink-0`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-white text-base">{cfg.name}</h3>
                    <p className="text-xs text-slate-400">{cfg.role}</p>
                  </div>
                </div>
                <StatusBadge status={status} />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/10 text-xs">
                <span className="text-slate-400">
                  {logs.filter((l) => l.agent === key).length} message(s)
                </span>
                {hasJson && (
                  <button
                    onClick={() => setJsonTab(jsonTab === key ? null : key)}
                    className="inline-flex items-center gap-1 text-cyan-300 hover:text-cyan-200 font-medium"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    {jsonTab === key ? 'Hide JSON' : 'Inspect JSON'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Validated Structured JSON Inspector */}
      {jsonTab && agentOutputs[jsonTab] && (
        <div className="glass-card rounded-2xl p-5 border-cyan-400/35 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-300">
              <Cpu className="w-4 h-4" />
              <span>
                VALIDATED_{jsonTab.toUpperCase()}_JSON · executionMode:{' '}
                {agentOutputs[jsonTab].executionMode || 'deterministic-demo'}
              </span>
            </div>
            <button
              onClick={() => setJsonTab(null)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <pre className="max-h-80 overflow-auto rounded-xl bg-navy-950 p-4 text-xs font-mono text-slate-200 border border-white/10">
            {JSON.stringify(agentOutputs[jsonTab], null, 2)}
          </pre>
        </div>
      )}

      {/* Agent Messages Feed + Revision Diffs */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3.5">
          <h3 className="font-display text-lg font-bold text-white">
            Agent Messages &amp; Audit Trail ({logs.length})
          </h3>
          {logs.map((log, idx) => {
            const cfg = AGENT_CONFIG[log.agent] || AGENT_CONFIG.mastermind;
            const Icon = cfg.icon;
            return (
              <div
                key={log.id || idx}
                className={`glass-card rounded-2xl p-5 border ${cfg.border}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className={`p-1.5 rounded-lg border ${cfg.pill}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="font-semibold text-sm text-white">{cfg.name}</span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-300">
                      {log.phase}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                      log.status === 'flagged'
                        ? 'bg-rose-500/20 text-rose-300'
                        : log.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-cyan-500/15 text-cyan-300'
                    }`}
                  >
                    {log.status === 'flagged'
                      ? 'Rejected / Flagged'
                      : log.status === 'approved'
                        ? 'Approved'
                        : 'Delivered'}
                  </span>
                </div>
                <h4 className="font-display font-bold text-white text-base mb-1">{log.title}</h4>
                <p className="text-sm text-slate-300 mb-3">{log.summary}</p>
                {Array.isArray(log.highlights) && log.highlights.length > 0 && (
                  <ul className="space-y-1.5">
                    {log.highlights.map((h, i) => (
                      <li
                        key={i}
                        className="text-xs text-slate-300 bg-navy-950/75 border border-white/5 rounded-lg px-3 py-2"
                      >
                        {h}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>

        {/* Revision Diffs & Alternatives */}
        <div className="lg:col-span-5 space-y-4">
          <h3 className="font-display text-lg font-bold text-white">
            Revision Loop &amp; Corrections ({revisions.length})
          </h3>
          {revisions.length === 0 ? (
            <div className="glass-card rounded-2xl p-6 text-sm text-slate-400">
              No revisions were triggered — all checks passed on the first pass.
            </div>
          ) : (
            revisions.map((rev) => (
              <div key={rev.id} className="glass-card rounded-2xl p-5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-amber-300 uppercase tracking-wider">
                    Feedback → Revised
                  </span>
                  <span className="text-slate-400">{rev.agent}</span>
                </div>
                <div className="font-semibold text-sm text-white">{rev.issue}</div>
                <div className="grid gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-200">
                    <span className="font-semibold uppercase text-[10px] block text-rose-400 mb-0.5">
                      Detected Error
                    </span>
                    {rev.before}
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-200">
                    <span className="font-semibold uppercase text-[10px] block text-emerald-400 mb-0.5">
                      Applied Correction
                    </span>
                    {rev.after}
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Workhorse Practical Alternatives */}
          {Array.isArray(activeEvent.alternatives) && activeEvent.alternatives.length > 0 && (
            <div className="glass-card rounded-2xl p-5 space-y-3">
              <h4 className="font-display font-bold text-sm text-white">
                Workhorse Practical Alternatives
              </h4>
              {activeEvent.alternatives.map((alt, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-navy-950/75 border border-white/5 text-xs space-y-1"
                >
                  <div className="font-semibold text-cyan-300">{alt.area}</div>
                  <p className="text-slate-300">{alt.suggestion}</p>
                </div>
              ))}
            </div>
          )}

          {/* Quick Links to Editable Modules */}
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h4 className="font-display font-bold text-sm text-white flex items-center justify-between">
              <span>Inspect &amp; Edit Outputs</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setActivePage('schedule')} className="btn-secondary !py-2 text-xs">
                Timetable <ArrowRight className="w-3 h-3" />
              </button>
              <button onClick={() => setActivePage('budget')} className="btn-secondary !py-2 text-xs">
                Budget <ArrowRight className="w-3 h-3" />
              </button>
              <button onClick={() => setActivePage('checklist')} className="btn-secondary !py-2 text-xs">
                Checklist <ArrowRight className="w-3 h-3" />
              </button>
              <button onClick={() => setActivePage('risks')} className="btn-secondary !py-2 text-xs">
                Risks <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
