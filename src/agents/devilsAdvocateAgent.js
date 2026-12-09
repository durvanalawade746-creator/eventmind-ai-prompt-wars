import {
  daysUntil,
  detectScheduleConflicts,
  formatCurrency,
  uid,
} from '../utils/formatters.js';
import { validateAdvocateOutput } from './schemas.js';

/**
 * AGENT 3: DEVIL'S ADVOCATE — Independent Auditor
 * Audits Mastermind's strategic JSON + Workhorse's execution JSON.
 */
export function computeAdvocateAudit(
  eventInput,
  mastermindPlan,
  workhorseOutput
) {

  const currency = eventInput.currency || 'INR';
  const totalBudget = Math.max(500, Number(eventInput.budget) || 50000);
  const guests = Math.max(5, Number(eventInput.guests) || 50);
  const leadDays = Math.max(1, daysUntil(eventInput.date));
  const req = eventInput.requirements || {};

  const errors = [];
  const risks = [];

  // 1. Check total calculated cost against available budget
  const totalCost = Number(workhorseOutput.totalCalculatedCost) || 0;
  if (totalCost > totalBudget) {
    errors.push({
      id: uid('err'),
      type: 'BUDGET_OVERRUN',
      responsibleAgent: 'workhorse',
      severity: 'Critical',
      message: `Workhorse cost (${formatCurrency(totalCost, currency)}) exceeds available budget (${formatCurrency(totalBudget, currency)}) by ${formatCurrency(totalCost - totalBudget, currency)}.`,
      suggestedCorrection: `Scale discretionary allocations down proportionally so total spend <= ${formatCurrency(totalBudget, currency)}.`,
    });
    risks.push({
      id: uid('rsk'),
      title: `Budget Overrun (${formatCurrency(totalCost - totalBudget, currency)} above cap)`,
      severity: 'Critical',
      category: 'Budget',
      detectedBy: "Devil's Advocate",
      impact: 'Vendor commitments will exhaust available funds before event day.',
      mitigation: `Rebalance line items to fit ${formatCurrency(totalBudget, currency)} cap.`,
      status: 'Open',
    });
  }

  // 2. Detect missing or insufficient emergency funds
  const reserveLine = (workhorseOutput.budgetAllocations || []).find(
    (b) => b.category === 'Emergency Reserve' || b.category === 'Contingency'
  );
  const reserveAmt = Number(reserveLine?.estimated) || 0;
  if (!reserveLine || reserveAmt < totalBudget * 0.05) {
    errors.push({
      id: uid('err'),
      type: 'LOW_RESERVE',
      responsibleAgent: 'workhorse',
      severity: 'High',
      message: `Emergency reserve (${formatCurrency(reserveAmt, currency)}) is below the minimum 5% (${formatCurrency(Math.round(totalBudget * 0.05), currency)}) threshold.`,
      suggestedCorrection: 'Ring-fence at least 8% of total budget into the Emergency Reserve Shield.',
    });
    risks.push({
      id: uid('rsk'),
      title: 'Missing / Underfunded Emergency Reserve',
      severity: 'Warning',
      category: 'Budget',
      detectedBy: "Devil's Advocate",
      impact: 'Zero cushion for surprise rentals, overtime, or last-minute guest additions.',
      mitigation: 'Lock 8% Emergency Reserve before paying vendor advances.',
      status: 'Open',
    });
  }

  // 3. Identify schedule overlaps
  const overlaps = detectScheduleConflicts(workhorseOutput.timetable || []);
  for (const ov of overlaps) {
    errors.push({
      id: uid('err'),
      type: 'SCHEDULE_OVERLAP',
      responsibleAgent: 'workhorse',
      severity: 'Critical',
      message: `Timetable collision: ${ov.message}`,
      suggestedCorrection: 'Adjust overlapping end/start times so every session runs sequentially with clean handoffs.',
    });
    risks.push({
      id: uid('rsk'),
      title: 'Run-of-Show Overlap Detected',
      severity: 'Critical',
      category: 'Schedule',
      detectedBy: "Devil's Advocate",
      impact: ov.message,
      mitigation: 'Enforce sequential handoff before guest arrivals.',
      status: 'Open',
    });
  }

  // 4. Identify unrealistic deadlines in Mastermind's task plan
  const unrealisticTasks = (mastermindPlan.tasks || []).filter(
    (t) => t.deadlineDaysBefore > leadDays
  );
  if (unrealisticTasks.length > 0) {
    errors.push({
      id: uid('err'),
      type: 'UNREALISTIC_DEADLINE',
      responsibleAgent: 'mastermind',
      severity: 'High',
      message: `${unrealisticTasks.length} Mastermind task deadline(s) exceed the ${leadDays} day(s) remaining until ${eventInput.date} (e.g., "${unrealisticTasks[0].title}" set to T-${unrealisticTasks[0].deadlineDaysBefore} days).`,
      suggestedCorrection: `Compress all task deadlines to <= T-${Math.max(0, leadDays - 1)} days and parallelize vendor outreach.`,
    });
    risks.push({
      id: uid('rsk'),
      title: `Compressed ${leadDays}-Day Procurement Window`,
      severity: 'Warning',
      category: 'Schedule',
      detectedBy: "Devil's Advocate",
      impact: 'Standard 2–3 week vendor timelines are impossible; rush fees apply.',
      mitigation: 'Shortlist 3 vendors simultaneously within 48 hours.',
      status: 'Open',
    });
  }

  // 5. Find missing tasks (Post-Event reconciliation or special instructions)
  const checklistTitles = (workhorseOutput.checklist || []).map((c) => c.title.toLowerCase());
  const hasPostEvent = (workhorseOutput.checklist || []).some(
    (c) => c.phase === 'After the Event' || c.phase === 'Post-Event'
  );
  const missingInstruction =
    req.instructions &&
    !checklistTitles.some((t) => t.includes(req.instructions.toLowerCase().slice(0, 12)));

  if (!hasPostEvent || missingInstruction) {
    errors.push({
      id: uid('err'),
      type: 'MISSING_TASK',
      responsibleAgent: missingInstruction ? 'mastermind' : 'workhorse',
      severity: 'Medium',
      message: missingInstruction
        ? `Special organizer instruction ("${req.instructions}") is missing from actionable checklist tasks.`
        : 'Checklist is missing a Post-Event invoice settlement & reconciliation task.',
      suggestedCorrection: 'Add explicit checklist items for special instructions and post-event settlement.',
    });
  }

  // 6. Check guest capacity & per-guest food feasibility (advisory risk, does not block if budget cap is respected)
  const foodLine = (workhorseOutput.budgetAllocations || []).find(
    (b) => b.category === 'Food and Catering' || b.category === 'Catering'
  );
  const foodAmt = Number(foodLine?.estimated) || 0;
  const perGuestFood = Math.round(foodAmt / guests);
  if (perGuestFood < 100 && currency === 'INR') {
    risks.push({
      id: uid('rsk'),
      title: `Tight Per-Guest Food Budget (${formatCurrency(perGuestFood, currency)}/guest)`,
      severity: 'Warning',
      category: 'Operations',
      detectedBy: "Devil's Advocate",
      impact: `With ${guests} guests, ${formatCurrency(perGuestFood, currency)} per plate limits multi-course options.`,
      mitigation: 'Opt for curated snack boxes / single-counter buffet to maintain quality.',
      status: 'Open',
    });
  }

  // Always attach a constructive venue/operations risk if none open
  if (risks.length === 0) {
    risks.push({
      id: uid('rsk'),
      title: `Day-of Power, AV & Guest Flow at ${eventInput.venue || 'Venue'}`,
      severity: 'Low',
      category: 'Operations',
      detectedBy: "Devil's Advocate",
      impact: `Peak check-in for ${guests} guests could cause brief lobby queues.`,
      mitigation: 'Deploy QR check-in lanes and confirm backup AV cables 45 mins prior.',
      status: 'Mitigated',
    });
  }

  const approved = errors.length === 0;
  const readinessScore = approved
    ? 95
    : Math.max(58, 92 - errors.length * 11);

  const output = {
    agent: 'advocate',
    role: 'Independent Auditor',
    executionMode: 'deterministic-demo',
    auditStatus: approved ? 'Approved' : 'Rejected',
    approved,
    readinessScore,
    summary: approved
      ? `Audit Passed: Total cost (${formatCurrency(totalCost, currency)}) fits within ${formatCurrency(totalBudget, currency)} cap, Emergency Reserve (${formatCurrency(reserveAmt, currency)}) is protected, 0 schedule overlaps, and all ${guests}-guest requirements are covered.`
      : `Audit Rejected: Found ${errors.length} blocking issue(s) across ${[...new Set(errors.map((e) => e.responsibleAgent))].join(' & ')}. Sending structured corrections for revision.`,
    errors,
    risks,
  };

  const validation = validateAdvocateOutput(output);
  if (!validation.valid) {
    throw new Error(`Devil's Advocate JSON validation failed: ${validation.errors.join(' ')}`);
  }

  return output;
}

export async function runDevilsAdvocateAgent(
  eventInput,
  mastermindPlan,
  workhorseOutput,
  options = {}
) {
  const { delayMs = 450 } = options;
  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return computeAdvocateAudit(eventInput, mastermindPlan, workhorseOutput);
}
