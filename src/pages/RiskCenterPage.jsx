import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  FlaskConical,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { ReadinessGauge } from '../components/charts/Charts';
import { EmptyState } from '../components/ui/StateViews';
import { analyzeEventRisks, simulateWhatIfScenario } from '../services/riskAnalyzer';
import { calculateEventReadiness } from '../services/readinessScorer';
import { uid } from '../utils/formatters';

const SCENARIOS = [
  { id: 'extra_guests_50', label: '+50 Extra Guests Arrive', icon: Users },
  { id: 'budget_cut_20', label: 'Budget Decreases by 20%', icon: Wallet },
  { id: 'venue_unavailable', label: 'Venue Becomes Unavailable', icon: AlertTriangle },
  { id: 'delay_1h', label: 'Event Delayed by 1 Hour', icon: CalendarClock },
];

function normalizeSeverity(sev) {
  if (sev === 'Critical' || sev === 'High') return 'High';
  if (sev === 'Warning' || sev === 'Medium') return 'Medium';
  return 'Low';
}

export function RiskCenterPage() {
  const {
    activeEvent,
    updateEvent,
    setActivePage,
    resetDemoData,
    runAutoRevise,
    showToast,
  } = useEvents();

  const [simulation, setSimulation] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newRisk, setNewRisk] = useState({
    title: '',
    description: '',
    severity: 'Medium',
    category: 'Operations',
    impact: '',
    mitigation: '',
  });

  // Combine saved risks with live 8-point scan preview
  const liveDetected = useMemo(
    () => (activeEvent ? analyzeEventRisks(activeEvent) : []),
    [activeEvent]
  );

  if (!activeEvent) {
    return (
      <EmptyState
        title="No Risk Audit Loaded"
        description="Create an event or load demo data to run Devil’s Advocate 8-point risk detection and the What-If Simulator."
        onCreate={() => setActivePage('create')}
        onRestoreDemo={resetDemoData}
      />
    );
  }

  const savedRisks = activeEvent.risks || [];
  // Merge saved risks with any novel live-detected rule findings
  const displayRisks = [
    ...savedRisks,
    ...liveDetected.filter((lr) => !savedRisks.some((sr) => sr.title === lr.title)),
  ];

  const highCount = displayRisks.filter(
    (r) => normalizeSeverity(r.severity) === 'High' && r.status !== 'Mitigated'
  ).length;
  const openCount = displayRisks.filter((r) => r.status === 'Open').length;
  const mitigatedCount = displayRisks.filter((r) => r.status === 'Mitigated').length;

  const handleRunFullScan = () => {
    const fresh = analyzeEventRisks(activeEvent);
    updateEvent(activeEvent.id, (ev) => {
      const existing = ev.risks || [];
      const novel = fresh.filter((f) => !existing.some((e) => e.title === f.title));
      return {
        ...ev,
        risks: [...novel, ...existing],
        approvalVerdict: {
          ...ev.approvalVerdict,
          readinessScore: Math.max(55, 96 - fresh.filter((r) => r.severity === 'High').length * 10 - fresh.length * 3),
        },
      };
    });
    showToast(
      fresh.length > 0
        ? `Devil's Advocate detected ${fresh.length} risk item(s) across 8 audit checks.`
        : '8-point audit clean — zero new risks detected!',
      fresh.length > 0 ? 'warning' : 'success'
    );
  };

  const handleRunScenario = (scenarioId) => {
    const result = simulateWhatIfScenario(activeEvent, scenarioId);
    setSimulation(result);
  };

  const handleApproveSimulation = () => {
    if (!simulation?.proposedPatch) return;
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      ...simulation.proposedPatch,
      revisions: [
        ...(ev.revisions || []),
        {
          id: uid('rev'),
          issue: `What-If Approved: ${simulation.title}`,
          before: 'Original baseline plan',
          after: simulation.explanation,
          agent: 'Organizer + What-If Simulator',
        },
      ],
    }));
    showToast(`Applied "${simulation.title}" to your event plan!`);
    setSimulation(null);
  };

  const updateRiskField = (id, field, value) => {
    updateEvent(activeEvent.id, (ev) => {
      const exists = (ev.risks || []).some((r) => r.id === id);
      if (!exists) {
        // Persist a live-detected risk when the user updates its status/mitigation
        const target = liveDetected.find((r) => r.id === id);
        if (!target) return ev;
        return {
          ...ev,
          risks: [{ ...target, [field]: value }, ...(ev.risks || [])],
        };
      }
      return {
        ...ev,
        risks: (ev.risks || []).map((r) => (r.id === id ? { ...r, [field]: value } : r)),
      };
    });
  };

  const deleteRisk = (id) => {
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      risks: (ev.risks || []).filter((r) => r.id !== id),
    }));
    showToast('Risk entry removed.', 'info');
  };

  const addCustomRisk = (e) => {
    e.preventDefault();
    if (!newRisk.title.trim()) return;
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      risks: [
        {
          ...newRisk,
          id: uid('rsk'),
          detectedBy: 'Organizer',
          status: 'Open',
          probabilityNote: null,
        },
        ...(ev.risks || []),
      ],
    }));
    setNewRisk({
      title: '',
      description: '',
      severity: 'Medium',
      category: 'Operations',
      impact: '',
      mitigation: '',
    });
    setShowAdd(false);
    showToast('Custom risk added.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-rose-400" />
            Advanced Risk Detection Center
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Devil&apos;s Advocate runs 8 continuous audit checks + non-destructive What-If
            simulations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleRunFullScan}
            className="btn-secondary border-rose-400/35 text-rose-200 text-xs sm:text-sm"
          >
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            Run 8-Point Audit
          </button>
          <button
            onClick={() => runAutoRevise(activeEvent.id)}
            className="btn-primary text-xs sm:text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Auto-Fix Budget &amp; Schedule
          </button>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="btn-secondary text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            Log Risk
          </button>
        </div>
      </div>

      {/* Summary Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5 flex items-center justify-center">
          <ReadinessGauge score={calculateEventReadiness(activeEvent).totalScore} />
        </div>
        <div className="glass-card rounded-2xl p-5 flex flex-col justify-center">
          <div className="text-xs text-slate-400 mb-1">High-Severity Open Risks</div>
          <div className="font-display text-3xl font-bold text-rose-400">{highCount}</div>
          <div className="text-xs text-slate-400 mt-1">Immediate attention required</div>
        </div>
        <div className="glass-card rounded-2xl p-5 flex flex-col justify-center">
          <div className="text-xs text-slate-400 mb-1">Total Open Watch Items</div>
          <div className="font-display text-3xl font-bold text-amber-300">{openCount}</div>
          <div className="text-xs text-slate-400 mt-1">Across 8 audit categories</div>
        </div>
        <div className="glass-card rounded-2xl p-5 flex flex-col justify-center">
          <div className="text-xs text-slate-400 mb-1">Mitigated Risks</div>
          <div className="font-display text-3xl font-bold text-emerald-400">{mitigatedCount}</div>
          <div className="text-xs text-slate-400 mt-1">Resolved by revisions or crew</div>
        </div>
      </div>

      {/* WHAT IF SIMULATOR */}
      <div className="glass-card rounded-2xl p-6 border-cyan-400/35 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300 mb-1">
              <FlaskConical className="w-4 h-4" />
              What-If Simulator
            </div>
            <h3 className="font-display text-xl font-bold text-white">
              Stress-Test Scenarios Without Overwriting Your Plan
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Select a scenario to calculate its exact impact on Schedule, Budget, and Checklist.
              Changes apply only if you approve.
            </p>
          </div>
          {simulation && (
            <button
              onClick={() => setSimulation(null)}
              className="btn-secondary !py-1.5 !px-3 text-xs self-start"
            >
              <X className="w-3.5 h-3.5" /> Close Preview
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SCENARIOS.map((sc) => {
            const Icon = sc.icon;
            const active = simulation?.scenarioId === sc.id;
            return (
              <button
                key={sc.id}
                onClick={() => handleRunScenario(sc.id)}
                className={`p-4 rounded-xl border text-left transition flex items-center gap-3 ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-white shadow-lg'
                    : 'bg-navy-950/75 border-white/10 text-slate-200 hover:border-cyan-400/40'
                }`}
              >
                <div className="w-9 h-9 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0 text-cyan-300">
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs sm:text-sm font-semibold">{sc.label}</span>
              </button>
            );
          })}
        </div>

        {/* Simulation Preview Panel */}
        {simulation && (
          <div className="rounded-2xl bg-navy-950/90 border border-violet-400/40 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <span className="text-[11px] font-mono text-amber-300 uppercase">
                  Simulation Preview · Original Plan Untouched
                </span>
                <h4 className="font-display text-lg font-bold text-white">{simulation.title}</h4>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setSimulation(null)}
                  className="btn-secondary !py-2 !px-3.5 text-xs"
                >
                  Discard
                </button>
                <button
                  onClick={handleApproveSimulation}
                  className="btn-primary !py-2 !px-4 text-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve &amp; Apply Changes
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">{simulation.explanation}</p>

            <div className="grid md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
                <div className="font-semibold text-violet-300 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5" /> Budget Impact
                </div>
                <p className="text-slate-300">{simulation.impacts.budget}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
                <div className="font-semibold text-cyan-300 flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5" /> Schedule Impact
                </div>
                <p className="text-slate-300">{simulation.impacts.schedule}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
                <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                  <CheckSquare className="w-3.5 h-3.5" /> Checklist Impact
                </div>
                <p className="text-slate-300">{simulation.impacts.checklist}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add Custom Risk Form */}
      {showAdd && (
        <form
          onSubmit={addCustomRisk}
          className="glass-card rounded-2xl p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3 border-cyan-400/30"
        >
          <input
            type="text"
            placeholder="Risk title *"
            value={newRisk.title}
            onChange={(e) => setNewRisk({ ...newRisk, title: e.target.value })}
            className="glass-input"
            required
          />
          <select
            value={newRisk.severity}
            onChange={(e) => setNewRisk({ ...newRisk, severity: e.target.value })}
            className="glass-input"
          >
            <option value="High">High Severity</option>
            <option value="Medium">Medium Severity</option>
            <option value="Low">Low Severity</option>
          </select>
          <input
            type="text"
            placeholder="Category (e.g., Venue, Budget)"
            value={newRisk.category}
            onChange={(e) => setNewRisk({ ...newRisk, category: e.target.value })}
            className="glass-input"
          />
          <input
            type="text"
            placeholder="Description"
            value={newRisk.description}
            onChange={(e) => setNewRisk({ ...newRisk, description: e.target.value })}
            className="glass-input sm:col-span-2 lg:col-span-3"
          />
          <input
            type="text"
            placeholder="Possible impact"
            value={newRisk.impact}
            onChange={(e) => setNewRisk({ ...newRisk, impact: e.target.value })}
            className="glass-input"
          />
          <input
            type="text"
            placeholder="Recommended solution"
            value={newRisk.mitigation}
            onChange={(e) => setNewRisk({ ...newRisk, mitigation: e.target.value })}
            className="glass-input sm:col-span-2"
          />
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Add Risk
            </button>
          </div>
        </form>
      )}

      {/* Risk List */}
      <div className="space-y-3.5">
        {displayRisks.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center">
            <ShieldCheck className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
            <div className="font-display font-bold text-white">Zero Risks Detected</div>
            <p className="text-sm text-slate-400 mt-1">
              All 8 Devil&apos;s Advocate rules passed cleanly.
            </p>
          </div>
        ) : (
          displayRisks.map((risk) => {
            const sev = normalizeSeverity(risk.severity);
            const sevStyles =
              sev === 'High'
                ? 'bg-rose-500/20 text-rose-300 border-rose-400/35'
                : sev === 'Medium'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/35'
                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-400/35';

            return (
              <div key={risk.id} className="glass-card rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${sevStyles}`}>
                      Severity: {sev}
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-white/5 text-slate-300 border border-white/10">
                      {risk.category}
                    </span>
                    {risk.probabilityNote && (
                      <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-violet-500/15 text-violet-200 border border-violet-400/25">
                        Probability: {risk.probabilityNote}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={risk.status}
                      onChange={(e) => updateRiskField(risk.id, 'status', e.target.value)}
                      className={`glass-input !w-auto !py-1 !px-2.5 text-xs font-semibold ${
                        risk.status === 'Mitigated'
                          ? 'text-emerald-300'
                          : risk.status === 'Open'
                            ? 'text-amber-300'
                            : 'text-slate-300'
                      }`}
                    >
                      <option value="Open">Open</option>
                      <option value="Mitigated">Mitigated</option>
                      <option value="Accepted">Accepted</option>
                    </select>
                    <button
                      onClick={() => deleteRisk(risk.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                      title="Delete risk"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="font-display font-bold text-white text-base flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                    {risk.title}
                  </h3>
                  {risk.description && (
                    <p className="text-xs sm:text-sm text-slate-300 mt-1">{risk.description}</p>
                  )}
                </div>

                <div className="grid md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-navy-950/75 border border-white/5">
                    <span className="text-[10px] uppercase tracking-wider text-rose-300 block mb-1">
                      Possible Impact
                    </span>
                    <p className="text-slate-200">{risk.impact || 'Operational disruption risk.'}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-navy-950/75 border border-white/5">
                    <span className="text-[10px] uppercase tracking-wider text-emerald-400 block mb-1">
                      Recommended Solution (Editable)
                    </span>
                    <input
                      type="text"
                      value={risk.mitigation}
                      onChange={(e) => updateRiskField(risk.id, 'mitigation', e.target.value)}
                      className="w-full bg-transparent text-slate-200 focus:outline-none focus:border-b focus:border-cyan-400/50"
                    />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
