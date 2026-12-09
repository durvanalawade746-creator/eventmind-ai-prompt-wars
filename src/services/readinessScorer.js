import { detectScheduleConflicts, formatCurrency } from '../utils/formatters.js';

function normalizeCat(cat) {
  if (cat === 'Catering') return 'Food and Catering';
  if (cat === 'Decor') return 'Decoration';
  if (cat === 'Production & AV' || cat === 'Operations') return 'Entertainment';
  if (cat === 'Contingency') return 'Emergency Reserve';
  return cat;
}

/**
 * Transparent 100-Point Event Readiness Score Calculator.
 * Computed strictly from the saved event's budget, schedule, checklist, risks, and agent audit.
 */
export function calculateEventReadiness(event) {
  if (!event) {
    return {
      totalScore: 0,
      grade: 'N/A',
      breakdown: [],
      recommendations: [],
    };
  }

  const currency = event.currency || 'INR';
  const totalBudget = Math.max(1, Number(event.budget) || 0);
  const budgetItems = event.budgetItems || [];
  const schedule = event.schedule || [];
  const checklist = event.checklist || [];
  const risks = event.risks || [];

  const totalEstimated = budgetItems.reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  const reserveAmt = budgetItems
    .filter((b) => normalizeCat(b.category) === 'Emergency Reserve')
    .reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  const reservePct = Math.round((reserveAmt / totalBudget) * 100);

  // 1. Budget Validity (25 pts)
  let budgetPts = 0;
  let budgetReason = '';
  if (totalEstimated > 0 && totalEstimated <= totalBudget) {
    budgetPts += 15;
    budgetReason = `Estimated cost (${formatCurrency(totalEstimated, currency)}) is within your ${formatCurrency(totalBudget, currency)} cap.`;
  } else if (totalEstimated > totalBudget) {
    budgetPts += 4;
    budgetReason = `Estimated cost exceeds cap by ${formatCurrency(totalEstimated - totalBudget, currency)}.`;
  } else {
    budgetReason = 'No budget items allocated yet.';
  }

  if (reservePct >= 5) {
    budgetPts += 10;
    budgetReason += ` Emergency Reserve is protected at ${reservePct}%.`;
  } else if (reserveAmt > 0) {
    budgetPts += 5;
    budgetReason += ` Emergency Reserve is low (${reservePct}% < 5% target).`;
  } else {
    budgetReason += ' Emergency Reserve is missing (0%).';
  }

  // 2. Schedule Completeness (20 pts)
  const conflicts = detectScheduleConflicts(schedule);
  let schedulePts = 0;
  if (schedule.length >= 4) schedulePts += 10;
  else if (schedule.length >= 1) schedulePts += 5;

  if (schedule.length > 0 && conflicts.length === 0) schedulePts += 10;

  const scheduleReason =
    schedule.length === 0
      ? 'No schedule blocks defined.'
      : `${schedule.length} scheduled activities with ${conflicts.length} time conflict(s).`;

  // 3. Checklist Completion (20 pts)
  const completedCount = checklist.filter((c) => c.completed).length;
  const checklistPts =
    checklist.length > 0 ? Math.round((completedCount / checklist.length) * 20) : 0;
  const checklistReason =
    checklist.length > 0
      ? `${completedCount} of ${checklist.length} tasks completed (${Math.round((completedCount / checklist.length) * 100)}%).`
      : 'No preparation tasks defined.';

  // 4. Risk Resolution (20 pts)
  const openHighRisks = risks.filter(
    (r) => (r.severity === 'High' || r.severity === 'Critical') && r.status === 'Open'
  );
  const mitigatedCount = risks.filter((r) => r.status === 'Mitigated').length;
  let riskPts = 0;
  if (openHighRisks.length === 0) riskPts += 10;
  if (risks.length === 0) {
    riskPts += 10;
  } else {
    riskPts += Math.round((mitigatedCount / risks.length) * 10);
  }
  const riskReason =
    risks.length === 0
      ? 'No open risks recorded.'
      : `${mitigatedCount} of ${risks.length} risks mitigated; ${openHighRisks.length} high-severity risk(s) open.`;

  // 5. Agent Audit Approval (15 pts)
  const isApproved = Boolean(event.approvalVerdict?.approved);
  const auditPts = isApproved ? 15 : 5;
  const auditReason = isApproved
    ? "Approved by Mastermind, Workhorse, and Devil's Advocate."
    : 'Pending re-approval after edits or unresolved flags.';

  const totalScore = Math.min(
    100,
    budgetPts + schedulePts + checklistPts + riskPts + auditPts
  );
  const grade =
    totalScore >= 90
      ? 'Excellent (Launch Ready)'
      : totalScore >= 75
        ? 'Good (Minor Actions Remaining)'
        : totalScore >= 55
          ? 'Fair (Needs Attention)'
          : 'At Risk (Action Required)';

  const breakdown = [
    { criterion: 'Budget Validity', earned: budgetPts, max: 25, reason: budgetReason },
    { criterion: 'Schedule Completeness', earned: schedulePts, max: 20, reason: scheduleReason },
    { criterion: 'Checklist Completion', earned: checklistPts, max: 20, reason: checklistReason },
    { criterion: 'Risk Resolution', earned: riskPts, max: 20, reason: riskReason },
    { criterion: 'Agent Audit Approval', earned: auditPts, max: 15, reason: auditReason },
  ];

  // Final Recommendations derived from actual gaps
  const recommendations = [];
  if (totalEstimated > totalBudget) {
    recommendations.push(
      `Rebalance budget allocations in the Budget Planner to eliminate the ${formatCurrency(totalEstimated - totalBudget, currency)} overrun.`
    );
  }
  if (reservePct < 5) {
    recommendations.push(
      `Increase Emergency Reserve to at least 8% (${formatCurrency(Math.round(totalBudget * 0.08), currency)}) before confirming vendor advances.`
    );
  }
  if (conflicts.length > 0) {
    recommendations.push(
      `Resolve ${conflicts.length} overlapping schedule slot(s) in Smart Schedule.`
    );
  }
  if (completedCount < checklist.length) {
    recommendations.push(
      `Complete the ${checklist.length - completedCount} remaining checklist task(s) prior to event day.`
    );
  }
  if (openHighRisks.length > 0) {
    recommendations.push(
      `Mitigate "${openHighRisks[0].title}" in the Risk Detection Center.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(
      'All readiness criteria are green. Distribute this executive dossier to your venue and operations leads.'
    );
  }

  return {
    totalScore,
    grade,
    breakdown,
    recommendations,
  };
}
