import {
  orchestrateEventPlan,
  orchestrateEventPlanSync,
} from '../agents/orchestrator';
import {
  daysUntil,
  detectScheduleConflicts,
  formatCurrency,
  minutesToTime,
  timeToMinutes,
  uid,
} from '../utils/formatters';

function roundAmount(num) {
  const n = Math.max(0, Number(num) || 0);
  if (n >= 10000) return Math.round(n / 100) * 100;
  if (n >= 1000) return Math.round(n / 50) * 50;
  return Math.round(n / 10) * 10;
}

export function buildSimulatedPlan(input) {
  return orchestrateEventPlanSync(input, 3);
}

export async function runMultiAgentPlanning(input, settings = {}, onProgress = null) {
  if (settings.aiMode === 'gemini' && settings.backendUrl) {
    try {
      const response = await fetch(`${settings.backendUrl.replace(/\/$/, '')}/api/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (response.ok) {
        const data = await response.json();
        if (data?.plan) {
          return {
            ...data.plan,
            engineSource: `Gemini Live API (${data.model || 'gemini-2.5-flash'})`,
          };
        }
      }
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Backend responded with ${response.status}`);
    } catch (err) {
      const simulated = await orchestrateEventPlan(input, { maxRevisions: 3, delayMs: 280, onProgress });
      return {
        ...simulated,
        fallbackReason: `Gemini backend unavailable (${err.message}). Executed deterministic local demo agents instead.`,
      };
    }
  }

  return orchestrateEventPlan(input, { maxRevisions: 3, delayMs: 280, onProgress });
}

/**
 * Live Devil's Advocate Audit on any user-edited event.
 */
export function auditExistingEvent(event, currency = 'INR') {
  const findings = [];
  const budgetItems = event.budgetItems || [];
  const schedule = event.schedule || [];
  const checklist = event.checklist || [];
  const totalEstimated = budgetItems.reduce((sum, i) => sum + (Number(i.estimated) || 0), 0);
  const totalBudget = Number(event.budget) || 0;

  if (totalEstimated > totalBudget) {
    findings.push({
      id: uid('rsk'),
      title: `Budget Overrun: ${formatCurrency(totalEstimated - totalBudget, currency)} over cap`,
      severity: 'Critical',
      category: 'Budget',
      detectedBy: "Devil's Advocate",
      impact: `Estimated costs (${formatCurrency(totalEstimated, currency)}) exceed total budget (${formatCurrency(totalBudget, currency)}).`,
      mitigation: 'Trim discretionary lines or run Auto-Fix to rebalance proportionally.',
      status: 'Open',
    });
  }

  const contingencyItem = budgetItems.find(
    (b) => b.category === 'Emergency Reserve' || b.category === 'Contingency'
  );
  const contingencyAmt = Number(contingencyItem?.estimated) || 0;
  if (!contingencyItem || contingencyAmt < totalBudget * 0.05) {
    findings.push({
      id: uid('rsk'),
      title: 'Insufficient Emergency Reserve (< 5% of budget)',
      severity: 'Warning',
      category: 'Budget',
      detectedBy: "Devil's Advocate",
      impact: 'Low protection against surprise vendor surcharges or day-of emergencies.',
      mitigation: 'Reserve 5–10% of total budget under Contingency before locking vendor deposits.',
      status: 'Open',
    });
  }

  const conflicts = detectScheduleConflicts(schedule);
  for (const conflict of conflicts) {
    findings.push({
      id: uid('rsk'),
      title: 'Schedule Time Overlap Detected',
      severity: 'Critical',
      category: 'Schedule',
      detectedBy: "Devil's Advocate",
      impact: conflict.message,
      mitigation: 'Shift the second block start time or shorten the preceding session.',
      status: 'Open',
    });
  }

  const cateringTotal = budgetItems
    .filter((b) => b.category === 'Food and Catering' || b.category === 'Catering')
    .reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  if ((event.guests || 0) > 0 && cateringTotal === 0) {
    findings.push({
      id: uid('rsk'),
      title: 'No Food / Catering Budget Allocated',
      severity: 'Warning',
      category: 'Operations',
      detectedBy: "Devil's Advocate",
      impact: `${event.guests} guests have no food or beverage line item assigned.`,
      mitigation: 'Add refreshments or catering service in the Budget Planner.',
      status: 'Open',
    });
  }

  const highIncomplete = checklist.filter(
    (c) => !c.completed && c.priority === 'High' && c.phase === 'Pre-Event'
  );
  const daysLeft = daysUntil(event.date);
  if (daysLeft <= 7 && highIncomplete.length > 0) {
    findings.push({
      id: uid('rsk'),
      title: `${highIncomplete.length} High-Priority Pre-Event Task(s) Still Open`,
      severity: 'Warning',
      category: 'Operations',
      detectedBy: "Devil's Advocate",
      impact: `Only ${Math.max(daysLeft, 0)} days remain until ${event.date}.`,
      mitigation: `Prioritize "${highIncomplete[0].title}" immediately.`,
      status: 'Open',
    });
  }

  return findings;
}

/**
 * Automatically revises budget overruns and schedule conflicts detected in user edits.
 */
export function autoReviseEvent(event, currency = 'INR') {
  const revisions = [...(event.revisions || [])];
  const totalBudget = Number(event.budget) || 0;
  let updatedBudget = [...(event.budgetItems || [])];

  const nonContingency = updatedBudget.filter(
    (b) => b.category !== 'Emergency Reserve' && b.category !== 'Contingency'
  );
  const nonContTotal = nonContingency.reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  const currentTotal = updatedBudget.reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  const hasAdequateContingency = updatedBudget.some(
    (b) =>
      (b.category === 'Emergency Reserve' || b.category === 'Contingency') &&
      Number(b.estimated) >= totalBudget * 0.05
  );

  if (currentTotal > totalBudget || !hasAdequateContingency) {
    const targetReserve = roundAmount(totalBudget * 0.08);
    const targetNonCont = Math.max(0, totalBudget - targetReserve);
    const scale = nonContTotal > 0 ? targetNonCont / nonContTotal : 1;

    updatedBudget = nonContingency.map((item) => ({
      ...item,
      estimated: Math.max(0, Math.round((Number(item.estimated) || 0) * scale)),
    }));
    updatedBudget.push({
      id: uid('bud'),
      category: 'Emergency Reserve',
      item: 'Auto-Balanced Emergency Reserve (8%)',
      estimated: targetReserve,
      actual: 0,
      vendor: 'Protected Reserve',
      status: 'Confirmed',
    });

    revisions.push({
      id: uid('rev'),
      issue: 'Live budget overrun / missing reserve detected by Devil’s Advocate',
      before: `${formatCurrency(currentTotal, currency)} total allocation`,
      after: `Rebalanced to ${formatCurrency(totalBudget, currency)} with ${formatCurrency(targetReserve, currency)} Emergency Reserve`,
      agent: 'Mastermind & Workhorse',
    });
  }

  const sortedSchedule = [...(event.schedule || [])].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
  );
  let fixedOverlap = false;
  for (let i = 0; i < sortedSchedule.length - 1; i++) {
    const prevEnd = timeToMinutes(sortedSchedule[i].endTime);
    const nextStart = timeToMinutes(sortedSchedule[i + 1].startTime);
    const nextEnd = timeToMinutes(sortedSchedule[i + 1].endTime);
    if (prevEnd > nextStart) {
      const duration = Math.max(15, nextEnd - nextStart);
      sortedSchedule[i + 1] = {
        ...sortedSchedule[i + 1],
        startTime: minutesToTime(prevEnd),
        endTime: minutesToTime(prevEnd + duration),
      };
      fixedOverlap = true;
    }
  }

  if (fixedOverlap) {
    revisions.push({
      id: uid('rev'),
      issue: 'Overlapping schedule blocks detected during live audit',
      before: 'Conflicting session end/start timestamps',
      after: 'Shifted conflicting blocks sequentially for conflict-free run-of-show',
      agent: 'Workhorse',
    });
  }

  const remainingFindings = auditExistingEvent(
    { ...event, budgetItems: updatedBudget, schedule: sortedSchedule },
    currency
  );

  const updatedRisks = (event.risks || []).map((r) =>
    r.category === 'Budget' || r.category === 'Schedule' ? { ...r, status: 'Mitigated' } : r
  );

  const newLog = {
    id: uid('log'),
    agent: 'advocate',
    phase: 'Final Approval',
    title: 'Live Re-Audit & Auto-Revision Completed',
    summary:
      remainingFindings.length === 0
        ? 'All budget and schedule conflicts resolved. Plan is re-certified.'
        : `Resolved major budget/schedule issues; ${remainingFindings.length} operational reminder(s) remain.`,
    highlights: [
      `Revised Budget Total: ${formatCurrency(updatedBudget.reduce((s, b) => s + Number(b.estimated), 0), currency)}`,
      `Schedule Overlaps: ${detectScheduleConflicts(sortedSchedule).length}`,
    ],
    status: remainingFindings.some((f) => f.severity === 'Critical') ? 'flagged' : 'approved',
  };

  return {
    ...event,
    budgetItems: updatedBudget,
    schedule: sortedSchedule,
    revisions,
    risks: updatedRisks,
    agentLogs: [...(event.agentLogs || []), newLog],
    approvalVerdict: {
      approved: !remainingFindings.some((f) => f.severity === 'Critical'),
      auditStatus: remainingFindings.some((f) => f.severity === 'Critical') ? 'Rejected' : 'Approved',
      readinessScore: remainingFindings.length === 0 ? 96 : 87,
      summary: 'Re-audited and balanced after user edits.',
    },
  };
}
