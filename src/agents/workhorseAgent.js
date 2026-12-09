import {
  formatCurrency,
  minutesToTime,
  timeToMinutes,
  uid,
} from '../utils/formatters.js';
import { validateWorkhorseOutput } from './schemas.js';

function roundRupee(n) {
  const val = Math.max(0, Number(n) || 0);
  if (val >= 10000) return Math.round(val / 100) * 100;
  if (val >= 1000) return Math.round(val / 50) * 50;
  return Math.round(val / 10) * 10;
}

/**
 * AGENT 2: WORKHORSE — Execution Specialist
 * Independent module converting Mastermind's strategic JSON into concrete deliverables.
 */
export function computeWorkhorseOutput(
  eventInput,
  mastermindPlan,
  feedbackFromAuditor = [],
  previousExecution = null
) {

  const venue = (eventInput.venue || 'Primary Venue').trim();
  const guests = Math.max(5, Number(eventInput.guests) || 50);
  const totalBudget = Math.max(500, Number(eventInput.budget) || 50000);
  const currency = eventInput.currency || 'INR';
  const req = eventInput.requirements || {};
  const prefs = eventInput.budgetPreferences || {};

  const isRevision = Boolean(previousExecution && feedbackFromAuditor.length > 0);
  const fixBudget = feedbackFromAuditor.some(
    (f) => f.type === 'BUDGET_OVERRUN' || f.type === 'LOW_RESERVE' || f.type === 'LOW_FOOD_PER_GUEST'
  );
  const fixSchedule = feedbackFromAuditor.some((f) => f.type === 'SCHEDULE_OVERLAP');
  const fixMissingTasks = feedbackFromAuditor.some((f) => f.type === 'MISSING_TASK');

  // 1. Complete every task assigned by Mastermind
  const completedTasks = mastermindPlan.tasks.map((t) => ({
    taskId: t.id,
    title: t.title,
    priority: t.priority,
    deadlineDaysBefore: t.deadlineDaysBefore,
    executionDeliverable:
      t.category === 'Venue'
        ? `Booked slot (${eventInput.startTime || '10:00'}–${eventInput.endTime || '18:00'}) & capacity layout for ${guests} at ${venue}.`
        : t.category === 'Food'
          ? `Portion sheet & menu spec prepared for "${req.food || 'Guest Catering'}" (${guests} pax).`
          : t.category === 'Decoration'
            ? `Zone staging diagram created for "${req.theme || 'Event Theme'}": ${req.decoration || 'Standard styling'}.`
            : t.category === 'Entertainment'
              ? `Tech rider & cue sheet compiled for "${req.entertainment || 'Main Stage AV'}".`
              : `Operational playbook finalized with dependencies [${t.dependencies.join(', ') || 'None'}].`,
    status: 'Completed',
  }));

  // 2. Build Timetable from Mastermind's initialSchedule
  // On Round 0 (initial draft), if no revision feedback yet, stage setup slightly overlaps guest welcome by 15 min
  // so Devil's Advocate catches the transition collision and Workhorse resolves it cleanly on Revision!
  let timetable = mastermindPlan.initialSchedule.map((block, idx) => {
    const startM = timeToMinutes(block.startTime);
    let endM = timeToMinutes(block.endTime);

    if (!isRevision && idx === 0 && endM - startM >= 30) {
      // Simulate realistic first-draft setup overrun bleeding 15 mins into welcome window
      endM += 15;
    }

    const categoryMap = ['Logistics', 'Program', 'Tech', 'Catering', 'Program'];
    const ownerMap = ['Ops Lead', 'Host / MC', 'Program Chair', 'Hospitality Lead', 'AV & Stage Lead'];

    return {
      id: previousExecution?.timetable?.[idx]?.id || uid('sch'),
      startTime: minutesToTime(startM),
      endTime: minutesToTime(endM),
      title: block.title,
      owner: ownerMap[idx] || 'Coordinator',
      location: `${venue} · ${block.phase}`,
      category: categoryMap[idx] || 'Program',
      notes:
        idx === 0 && req.decoration
          ? `Decor staging: ${req.decoration}.`
          : idx === 3 && req.food
            ? `Menu: ${req.food} (${guests} guests).`
            : idx === 4 && req.entertainment
              ? `Entertainment: ${req.entertainment}.`
              : `Executed for ${guests} guests at ${venue}.`,
    };
  });

  if (fixSchedule || isRevision) {
    // Ensure strictly non-overlapping sequential blocks with a clean 10-min buffer note
    const sorted = [...timetable].sort(
      (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
    );
    for (let i = 0; i < sorted.length - 1; i++) {
      const prevEnd = timeToMinutes(sorted[i].endTime);
      const nextStart = timeToMinutes(sorted[i + 1].startTime);
      if (prevEnd > nextStart) {
        sorted[i] = {
          ...sorted[i],
          endTime: sorted[i + 1].startTime,
          notes: `${sorted[i].notes} [Revised: Setup locked before guest arrival]`,
        };
      }
    }
    timetable = sorted;
  }

  // 3. Calculate Budget Allocations
  const getCatSuggested = (name, fallbackRatio) => {
    const found = mastermindPlan.budgetCategories.find((c) => c.category === name);
    return found ? found.suggestedCeiling : Math.round(totalBudget * fallbackRatio);
  };

  const rawVenue = Number(prefs.venue) > 0 ? Number(prefs.venue) : getCatSuggested('Venue', 0.22);
  const rawFood = Number(prefs.food) > 0 ? Number(prefs.food) : getCatSuggested('Food', 0.28);
  const rawDecor =
    Number(prefs.decoration) > 0 ? Number(prefs.decoration) : getCatSuggested('Decoration', 0.14);
  const rawEnt =
    Number(prefs.entertainment) > 0
      ? Number(prefs.entertainment)
      : getCatSuggested('Entertainment', 0.24);
  const rawReserve =
    prefs.emergencyReserve !== undefined && prefs.emergencyReserve !== ''
      ? Math.max(0, Number(prefs.emergencyReserve))
      : getCatSuggested('Emergency Reserve', 0.12);

  let allocVenue = rawVenue;
  let allocFood = rawFood;
  let allocDecor = rawDecor;
  let allocEnt = rawEnt;
  let allocReserve = rawReserve;

  // Carve out realistic shares for Photography (5%), Transportation (4%), Marketing (4%), Miscellaneous (3%)
  const photoRatio = 0.05;
  const transportRatio = 0.04;
  const marketingRatio = 0.04;
  const miscRatio = 0.03;
  const supportTotal = roundRupee(totalBudget * (photoRatio + transportRatio + marketingRatio + miscRatio));

  let allocPhoto = roundRupee(totalBudget * photoRatio);
  let allocTransport = roundRupee(totalBudget * transportRatio);
  let allocMarketing = roundRupee(totalBudget * marketingRatio);
  let allocMisc = Math.max(0, supportTotal - (allocPhoto + allocTransport + allocMarketing));

  if (!isRevision) {
    const userSum = rawVenue + rawFood + rawDecor + rawEnt + rawReserve;
    if (userSum <= totalBudget) {
      allocVenue = roundRupee(rawVenue * 0.94);
      allocFood = roundRupee(rawFood * 0.94);
      allocDecor = roundRupee(rawDecor * 0.92);
      allocEnt = roundRupee(rawEnt * 0.94);
      // Initial draft omits full reserve or over-allocates with supporting categories (+7%)
      allocPhoto = roundRupee(totalBudget * 0.06);
      allocTransport = roundRupee(totalBudget * 0.05);
      allocMarketing = roundRupee(totalBudget * 0.05);
      allocMisc = roundRupee(totalBudget * 0.05);
      allocReserve = rawReserve > totalBudget * 0.05 ? roundRupee(rawReserve * 0.35) : rawReserve;
    }
  } else if (fixBudget) {
    allocReserve = Math.max(roundRupee(totalBudget * 0.08), Math.min(rawReserve, roundRupee(totalBudget * 0.2)));
    const coreRemaining = Math.max(0, totalBudget - allocReserve - supportTotal);
    const nonReserve = Math.max(1, rawVenue + rawFood + rawDecor + rawEnt);
    const scale = coreRemaining / nonReserve;

    allocVenue = roundRupee(rawVenue * scale);
    allocFood = roundRupee(rawFood * scale);
    allocDecor = roundRupee(rawDecor * scale);
    allocEnt = Math.max(0, coreRemaining - (allocVenue + allocFood + allocDecor));
  }

  const budgetAllocations = [
    {
      id: previousExecution?.budgetAllocations?.[0]?.id || uid('bud'),
      category: 'Venue',
      item: `Estimated Venue & Facilities — ${venue}`,
      estimated: allocVenue,
      actual: 0,
      vendor: 'Estimate Only (No Vendor Quote)',
      status: 'Estimated',
    },
    {
      id: previousExecution?.budgetAllocations?.[1]?.id || uid('bud'),
      category: 'Food and Catering',
      item: req.food
        ? `Estimated Catering: ${req.food} (${guests} guests)`
        : `Estimated Guest Catering (${guests} guests)`,
      estimated: allocFood,
      actual: 0,
      vendor: 'Estimate Only (No Vendor Quote)',
      status: 'Estimated',
    },
    {
      id: previousExecution?.budgetAllocations?.[2]?.id || uid('bud'),
      category: 'Decoration',
      item: req.decoration
        ? `Estimated Decor (${req.theme || 'Theme'}): ${req.decoration}`
        : `Estimated Theme Decoration${req.theme ? `: ${req.theme}` : ''}`,
      estimated: allocDecor,
      actual: 0,
      vendor: 'Estimate Only (No Vendor Quote)',
      status: 'Estimated',
    },
    {
      id: previousExecution?.budgetAllocations?.[3]?.id || uid('bud'),
      category: 'Entertainment',
      item: req.entertainment
        ? `Estimated Entertainment & AV: ${req.entertainment}`
        : 'Estimated Sound, Lighting & Entertainment',
      estimated: allocEnt,
      actual: 0,
      vendor: 'Estimate Only (No Vendor Quote)',
      status: 'Estimated',
    },
    {
      id: previousExecution?.budgetAllocations?.[4]?.id || uid('bud'),
      category: 'Photography',
      item: 'Estimated Event Photography & Highlights',
      estimated: allocPhoto,
      actual: 0,
      vendor: 'Estimate Only (No Vendor Quote)',
      status: 'Estimated',
    },
    {
      id: previousExecution?.budgetAllocations?.[5]?.id || uid('bud'),
      category: 'Transportation',
      item: 'Estimated Logistics, Crew & Guest Transit',
      estimated: allocTransport,
      actual: 0,
      vendor: 'Estimate Only (No Vendor Quote)',
      status: 'Estimated',
    },
    {
      id: previousExecution?.budgetAllocations?.[6]?.id || uid('bud'),
      category: 'Marketing',
      item: 'Estimated Invites, Signage & Digital Promo',
      estimated: allocMarketing,
      actual: 0,
      vendor: 'Estimate Only (No Vendor Quote)',
      status: 'Estimated',
    },
    {
      id: previousExecution?.budgetAllocations?.[7]?.id || uid('bud'),
      category: 'Miscellaneous',
      item: 'Estimated Printing, Permits & Misc Supplies',
      estimated: allocMisc,
      actual: 0,
      vendor: 'Estimate Only (No Vendor Quote)',
      status: 'Estimated',
    },
    {
      id: previousExecution?.budgetAllocations?.[8]?.id || uid('bud'),
      category: 'Emergency Reserve',
      item: 'Protected Emergency Reserve Shield',
      estimated: allocReserve,
      actual: 0,
      vendor: 'Internal Reserve',
      status: 'Confirmed',
    },
  ];

  const totalCalculatedCost = budgetAllocations.reduce(
    (s, item) => s + (Number(item.estimated) || 0),
    0
  );

  // 4. Generate Preparation Checklist from Mastermind tasks across 5 lifecycle stages
  const mapStage = (daysBefore) => {
    if (daysBefore < 0) return 'After the Event';
    if (daysBefore === 0) return 'Event Day';
    if (daysBefore === 1) return 'One Day Before';
    if (daysBefore <= 7) return 'One Week Before';
    return 'Before the Event';
  };

  const checklist = mastermindPlan.tasks.map((task) => ({
    id: uid('chk'),
    title: task.title,
    phase: mapStage(task.deadlineDaysBefore),
    priority: task.priority,
    status: 'Pending',
    owner:
      task.category === 'Venue'
        ? 'Ops Lead'
        : task.category === 'Food'
          ? 'Hospitality Lead'
          : task.category === 'Decoration'
            ? 'Decor Lead'
            : task.category === 'Entertainment'
              ? 'AV Producer'
              : 'Event Director',
    dueOffsetDays: task.deadlineDaysBefore,
    completed: false,
  }));

  if (fixMissingTasks || isRevision) {
    if (req.instructions && !checklist.some((c) => c.title.includes(req.instructions))) {
      checklist.push({
        id: uid('chk'),
        title: `[Organizer Instruction] ${req.instructions}`,
        phase: 'Event Day',
        priority: 'High',
        status: 'Pending',
        owner: 'Event Director',
        dueOffsetDays: 0,
        completed: false,
      });
    }
    checklist.push({
      id: uid('chk'),
      title: `Reconcile all final vendor invoices against ${formatCurrency(totalBudget, currency)} cap`,
      phase: 'After the Event',
      priority: 'Medium',
      status: 'Pending',
      owner: 'Finance Lead',
      dueOffsetDays: -2,
      completed: false,
    });
  }

  // 5. Practical Alternatives
  const alternatives = [
    {
      area: 'Food & Hospitality',
      suggestion: `Use curated buffet stations instead of plated service to stretch ${formatCurrency(allocFood, currency)} comfortably across ${guests} guests.`,
    },
    {
      area: 'Decoration & Theme',
      suggestion: `Focus lighting and "${req.theme || 'event theme'}" focal backdrop at the main stage & photo entry rather than low-visibility corners.`,
    },
    {
      area: 'Contingency & Risk',
      suggestion: `Keep ${formatCurrency(allocReserve, currency)} unspent until T-24h to cover last-minute guest additions or power/AV extras at ${venue}.`,
    },
  ];

  const output = {
    agent: 'workhorse',
    role: 'Execution Specialist',
    executionMode: 'deterministic-demo',
    revisionApplied: isRevision,
    executionSummary: isRevision
      ? `Revised execution package: balanced total cost to ${formatCurrency(totalCalculatedCost, currency)} (including ${formatCurrency(allocReserve, currency)} Emergency Reserve), eliminated schedule overlap, and updated checklist.`
      : `Initial execution draft v1.0: ${completedTasks.length} tasks executed, ${timetable.length} timetable blocks, ${formatCurrency(totalCalculatedCost, currency)} total calculated cost.`,
    completedTasks,
    timetable,
    budgetAllocations,
    checklist,
    alternatives,
    totalCalculatedCost,
  };

  const validation = validateWorkhorseOutput(output);
  if (!validation.valid) {
    throw new Error(`Workhorse JSON validation failed: ${validation.errors.join(' ')}`);
  }

  return output;
}

export async function runWorkhorseAgent(
  eventInput,
  mastermindPlan,
  feedbackFromAuditor = [],
  previousExecution = null,
  options = {}
) {
  const { delayMs = 500 } = options;
  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return computeWorkhorseOutput(
    eventInput,
    mastermindPlan,
    feedbackFromAuditor,
    previousExecution
  );
}
