import { computeMastermindPlan, runMastermindAgent } from './mastermindAgent.js';
import { computeWorkhorseOutput, runWorkhorseAgent } from './workhorseAgent.js';
import { computeAdvocateAudit, runDevilsAdvocateAgent } from './devilsAdvocateAgent.js';
import { formatCurrency, uid } from '../utils/formatters.js';

function buildFinalResult({
  eventInput,
  mastermindPlan,
  workhorseOutput,
  advocateOutput,
  agentLogs,
  revisions,
  revisionCount,
  maxRevisions,
}) {
  const finalRisks = advocateOutput.approved
    ? advocateOutput.risks.map((r) =>
        r.category === 'Budget' || r.category === 'Schedule' ? { ...r, status: 'Mitigated' } : r
      )
    : advocateOutput.risks;

  return {
    agentLogs,
    revisions,
    revisionCount,
    maxRevisions,
    schedule: workhorseOutput.timetable,
    budgetItems: workhorseOutput.budgetAllocations,
    checklist: workhorseOutput.checklist,
    alternatives: workhorseOutput.alternatives,
    risks: finalRisks,
    agentOutputs: {
      mastermind: mastermindPlan,
      workhorse: workhorseOutput,
      advocate: advocateOutput,
    },
    approvalVerdict: {
      approved: advocateOutput.approved,
      auditStatus: advocateOutput.auditStatus,
      readinessScore: advocateOutput.readinessScore,
      summary: advocateOutput.summary,
    },
    engineSource: 'Deterministic Demo Agents (No External LLM API Called)',
  };
}

/**
 * Synchronous 3-agent orchestration used for initial LocalStorage demo seeding.
 */
export function orchestrateEventPlanSync(eventInput, maxRevisions = 3) {
  const currency = eventInput.currency || 'INR';
  const agentLogs = [];
  const revisions = [];
  let revisionCount = 0;

  let mastermindPlan = computeMastermindPlan(eventInput, [], null);
  agentLogs.push({
    id: uid('log'),
    agent: 'mastermind',
    phase: 'Initial Strategy',
    title: `Mastermind Generated Strategic Task Plan (${mastermindPlan.tasks.length} Tasks)`,
    summary: mastermindPlan.strategySummary,
    highlights: mastermindPlan.tasks.map(
      (t) => `[${t.priority} · T-${t.deadlineDaysBefore}d] ${t.title} (Deps: ${t.dependencies.join(', ') || 'None'})`
    ),
    status: 'complete',
    round: 0,
  });

  let workhorseOutput = computeWorkhorseOutput(eventInput, mastermindPlan, [], null);
  agentLogs.push({
    id: uid('log'),
    agent: 'workhorse',
    phase: 'Deliverables',
    title: 'Workhorse Compiled Timetable, Budget & Checklist (Draft v1.0)',
    summary: workhorseOutput.executionSummary,
    highlights: [
      `Total Calculated Cost: ${formatCurrency(workhorseOutput.totalCalculatedCost, currency)} vs Cap ${formatCurrency(eventInput.budget, currency)}`,
      `Timetable Blocks: ${workhorseOutput.timetable.length} | Checklist Tasks: ${workhorseOutput.checklist.length}`,
    ],
    status: 'complete',
    round: 0,
  });

  let advocateOutput = computeAdvocateAudit(eventInput, mastermindPlan, workhorseOutput);
  while (!advocateOutput.approved && revisionCount < maxRevisions) {
    agentLogs.push({
      id: uid('log'),
      agent: 'advocate',
      phase: `Audit Round ${revisionCount + 1}`,
      title: `Devil's Advocate Rejected Plan — ${advocateOutput.errors.length} Error(s) Detected`,
      summary: advocateOutput.summary,
      highlights: advocateOutput.errors.map(
        (e) => `[${e.severity} → ${e.responsibleAgent.toUpperCase()}] ${e.message}`
      ),
      status: 'flagged',
      round: revisionCount,
    });

    const prevCost = workhorseOutput.totalCalculatedCost;
    const mastermindErrors = advocateOutput.errors.filter((e) => e.responsibleAgent === 'mastermind');
    const workhorseErrors = advocateOutput.errors.filter((e) => e.responsibleAgent === 'workhorse');
    revisionCount += 1;

    if (mastermindErrors.length > 0) {
      mastermindPlan = computeMastermindPlan(eventInput, mastermindErrors, mastermindPlan);
      agentLogs.push({
        id: uid('log'),
        agent: 'mastermind',
        phase: `Revision #${revisionCount}`,
        title: 'Mastermind Revised Strategy Based on Auditor Feedback',
        summary: mastermindPlan.strategySummary,
        highlights: mastermindErrors.map((e) => `Fixed: ${e.suggestedCorrection}`),
        status: 'complete',
        round: revisionCount,
      });
    }

    if (workhorseErrors.length > 0 || mastermindErrors.length > 0) {
      workhorseOutput = computeWorkhorseOutput(
        eventInput,
        mastermindPlan,
        [...workhorseErrors, ...mastermindErrors],
        workhorseOutput
      );
      agentLogs.push({
        id: uid('log'),
        agent: 'workhorse',
        phase: `Revision #${revisionCount}`,
        title: `Workhorse Updated Deliverables (Revision #${revisionCount})`,
        summary: workhorseOutput.executionSummary,
        highlights: workhorseErrors.map((e) => `Resolved: ${e.suggestedCorrection}`),
        status: 'complete',
        round: revisionCount,
      });
    }

    advocateOutput.errors.forEach((err) => {
      revisions.push({
        id: uid('rev'),
        issue: err.message,
        before:
          err.type === 'BUDGET_OVERRUN'
            ? `Total cost ${formatCurrency(prevCost, currency)} vs cap ${formatCurrency(eventInput.budget, currency)}`
            : err.message,
        after:
          err.type === 'BUDGET_OVERRUN'
            ? `Rebalanced to ${formatCurrency(workhorseOutput.totalCalculatedCost, currency)} within cap`
            : err.suggestedCorrection,
        agent: err.responsibleAgent === 'mastermind' ? 'Mastermind' : 'Workhorse',
      });
    });

    advocateOutput = computeAdvocateAudit(eventInput, mastermindPlan, workhorseOutput);
  }

  agentLogs.push({
    id: uid('log'),
    agent: 'advocate',
    phase: advocateOutput.approved ? 'Final Approval' : 'Max Revisions Reached',
    title: advocateOutput.approved
      ? `Devil's Advocate Approved Plan After ${revisionCount} Revision(s)`
      : `Max Revision Limit (${maxRevisions}) Reached`,
    summary: advocateOutput.summary,
    highlights: [
      `Audit Status: ${advocateOutput.auditStatus}`,
      `Total Cost: ${formatCurrency(workhorseOutput.totalCalculatedCost, currency)} / ${formatCurrency(eventInput.budget, currency)}`,
      `Readiness Score: ${advocateOutput.readinessScore}/100`,
    ],
    status: advocateOutput.approved ? 'approved' : 'flagged',
    round: revisionCount,
  });

  return buildFinalResult({
    eventInput,
    mastermindPlan,
    workhorseOutput,
    advocateOutput,
    agentLogs,
    revisions,
    revisionCount,
    maxRevisions,
  });
}

/**
 * Coordinates Mastermind -> Workhorse -> Devil's Advocate with iterative revision loop.
 */
export async function orchestrateEventPlan(eventInput, options = {}) {
  const { maxRevisions = 3, delayMs = 350, onProgress } = options;
  const currency = eventInput.currency || 'INR';

  const agentLogs = [];
  const revisions = [];
  let revisionCount = 0;

  const emit = (payload) => {
    if (typeof onProgress === 'function') {
      onProgress({
        revisionCount,
        maxRevisions,
        logs: [...agentLogs],
        revisions: [...revisions],
        ...payload,
      });
    }
  };

  // --- STEP 1: MASTERMIND ---
  emit({
    phase: 'Mastermind Strategy',
    progress: 15,
    statuses: { mastermind: 'Thinking', workhorse: 'Standby', advocate: 'Standby' },
  });

  let mastermindPlan = await runMastermindAgent(eventInput, [], null, { delayMs });

  agentLogs.push({
    id: uid('log'),
    agent: 'mastermind',
    phase: 'Initial Strategy',
    title: `Mastermind Generated Strategic Task Plan (${mastermindPlan.tasks.length} Tasks)`,
    summary: mastermindPlan.strategySummary,
    highlights: mastermindPlan.tasks.map(
      (t) => `[${t.priority} · T-${t.deadlineDaysBefore}d] ${t.title} (Deps: ${t.dependencies.join(', ') || 'None'})`
    ),
    status: 'complete',
    round: 0,
  });

  emit({
    phase: 'Workhorse Execution',
    progress: 35,
    statuses: { mastermind: 'Approved', workhorse: 'Working', advocate: 'Standby' },
    mastermindJson: mastermindPlan,
  });

  // --- STEP 2: WORKHORSE ---
  let workhorseOutput = await runWorkhorseAgent(eventInput, mastermindPlan, [], null, { delayMs });

  agentLogs.push({
    id: uid('log'),
    agent: 'workhorse',
    phase: 'Deliverables',
    title: 'Workhorse Compiled Timetable, Budget & Checklist (Draft v1.0)',
    summary: workhorseOutput.executionSummary,
    highlights: [
      `Total Calculated Cost: ${formatCurrency(workhorseOutput.totalCalculatedCost, currency)} vs Cap ${formatCurrency(eventInput.budget, currency)}`,
      `Timetable Blocks: ${workhorseOutput.timetable.length} | Checklist Tasks: ${workhorseOutput.checklist.length}`,
      `Alternatives Suggested: ${workhorseOutput.alternatives.length}`,
    ],
    status: 'complete',
    round: 0,
  });

  emit({
    phase: "Devil's Advocate Audit",
    progress: 55,
    statuses: { mastermind: 'Approved', workhorse: 'Approved', advocate: 'Reviewing' },
    mastermindJson: mastermindPlan,
    workhorseJson: workhorseOutput,
  });

  // --- STEP 3: DEVIL'S ADVOCATE + REVISION LOOP ---
  let advocateOutput = await runDevilsAdvocateAgent(
    eventInput,
    mastermindPlan,
    workhorseOutput,
    { delayMs }
  );

  while (!advocateOutput.approved && revisionCount < maxRevisions) {
    // Log rejection and specific errors
    agentLogs.push({
      id: uid('log'),
      agent: 'advocate',
      phase: `Audit Round ${revisionCount + 1}`,
      title: `Devil's Advocate Rejected Plan — ${advocateOutput.errors.length} Error(s) Detected`,
      summary: advocateOutput.summary,
      highlights: advocateOutput.errors.map(
        (e) => `[${e.severity} → ${e.responsibleAgent.toUpperCase()}] ${e.message} | Fix: ${e.suggestedCorrection}`
      ),
      status: 'flagged',
      round: revisionCount,
    });

    const prevCost = workhorseOutput.totalCalculatedCost;
    const mastermindErrors = advocateOutput.errors.filter(
      (e) => e.responsibleAgent === 'mastermind'
    );
    const workhorseErrors = advocateOutput.errors.filter(
      (e) => e.responsibleAgent === 'workhorse'
    );

    revisionCount += 1;

    emit({
      phase: `Revision Cycle ${revisionCount}/${maxRevisions}`,
      progress: Math.min(88, 55 + revisionCount * 12),
      statuses: {
        mastermind: mastermindErrors.length > 0 ? 'Working' : 'Approved',
        workhorse: workhorseErrors.length > 0 || mastermindErrors.length > 0 ? 'Working' : 'Approved',
        advocate: 'Reviewing',
      },
      mastermindJson: mastermindPlan,
      workhorseJson: workhorseOutput,
      advocateJson: advocateOutput,
    });

    // Send feedback to responsible agents and revise
    if (mastermindErrors.length > 0) {
      mastermindPlan = await runMastermindAgent(
        eventInput,
        mastermindErrors,
        mastermindPlan,
        { delayMs }
      );
      agentLogs.push({
        id: uid('log'),
        agent: 'mastermind',
        phase: `Revision #${revisionCount}`,
        title: `Mastermind Revised Strategy Based on Auditor Feedback`,
        summary: mastermindPlan.strategySummary,
        highlights: mastermindErrors.map((e) => `Fixed: ${e.suggestedCorrection}`),
        status: 'complete',
        round: revisionCount,
      });
    }

    // Workhorse always refreshes execution if either Workhorse errors exist or Mastermind updated tasks
    if (workhorseErrors.length > 0 || mastermindErrors.length > 0) {
      const combinedFeedback = [...workhorseErrors, ...mastermindErrors];
      workhorseOutput = await runWorkhorseAgent(
        eventInput,
        mastermindPlan,
        combinedFeedback,
        workhorseOutput,
        { delayMs }
      );
      agentLogs.push({
        id: uid('log'),
        agent: 'workhorse',
        phase: `Revision #${revisionCount}`,
        title: `Workhorse Updated Deliverables (Revision #${revisionCount})`,
        summary: workhorseOutput.executionSummary,
        highlights: workhorseErrors.map((e) => `Resolved: ${e.suggestedCorrection}`),
        status: 'complete',
        round: revisionCount,
      });
    }

    // Record human-readable revision diffs
    advocateOutput.errors.forEach((err) => {
      revisions.push({
        id: uid('rev'),
        issue: err.message,
        before:
          err.type === 'BUDGET_OVERRUN'
            ? `Total cost ${formatCurrency(prevCost, currency)} vs cap ${formatCurrency(eventInput.budget, currency)}`
            : err.message,
        after:
          err.type === 'BUDGET_OVERRUN'
            ? `Rebalanced to ${formatCurrency(workhorseOutput.totalCalculatedCost, currency)} within cap`
            : err.suggestedCorrection,
        agent: err.responsibleAgent === 'mastermind' ? 'Mastermind' : 'Workhorse',
      });
    });

    // Re-run audit
    emit({
      phase: `Re-Auditing Revision #${revisionCount}`,
      progress: Math.min(92, 65 + revisionCount * 10),
      statuses: { mastermind: 'Approved', workhorse: 'Approved', advocate: 'Reviewing' },
      mastermindJson: mastermindPlan,
      workhorseJson: workhorseOutput,
    });

    advocateOutput = await runDevilsAdvocateAgent(
      eventInput,
      mastermindPlan,
      workhorseOutput,
      { delayMs }
    );
  }

  // Final Audit Log
  agentLogs.push({
    id: uid('log'),
    agent: 'advocate',
    phase: advocateOutput.approved ? 'Final Approval' : 'Max Revisions Reached',
    title: advocateOutput.approved
      ? `Devil's Advocate Approved Plan After ${revisionCount} Revision(s)`
      : `Max Revision Limit (${maxRevisions}) Reached — Manual Review Recommended`,
    summary: advocateOutput.summary,
    highlights: [
      `Audit Status: ${advocateOutput.auditStatus}`,
      `Total Cost: ${formatCurrency(workhorseOutput.totalCalculatedCost, currency)} / ${formatCurrency(eventInput.budget, currency)}`,
      `Readiness Score: ${advocateOutput.readinessScore}/100`,
    ],
    status: advocateOutput.approved ? 'approved' : 'flagged',
    round: revisionCount,
  });

  emit({
    phase: advocateOutput.approved ? 'Approved' : 'Review Required',
    progress: 100,
    statuses: {
      mastermind: 'Approved',
      workhorse: 'Approved',
      advocate: advocateOutput.approved ? 'Approved' : 'Reviewing',
    },
    mastermindJson: mastermindPlan,
    workhorseJson: workhorseOutput,
    advocateJson: advocateOutput,
  });

  return buildFinalResult({
    eventInput,
    mastermindPlan,
    workhorseOutput,
    advocateOutput,
    agentLogs,
    revisions,
    revisionCount,
    maxRevisions,
  });
}
