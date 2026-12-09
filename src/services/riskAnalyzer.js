import {
  daysUntil,
  detectScheduleConflicts,
  formatCurrency,
  minutesToTime,
  timeToMinutes,
  uid,
} from '../utils/formatters.js';

function normalizeCat(cat) {
  if (cat === 'Catering') return 'Food and Catering';
  if (cat === 'Decor') return 'Decoration';
  if (cat === 'Production & AV' || cat === 'Operations') return 'Entertainment';
  if (cat === 'Contingency') return 'Emergency Reserve';
  return cat;
}

/**
 * Devil's Advocate 8-Point Rule-Based Risk Analyzer.
 * Inspects budget, schedule, checklist, deadlines, reserve, capacity, contingency, and resources.
 */
export function analyzeEventRisks(event) {
  if (!event) return [];
  const currency = event.currency || 'INR';
  const totalBudget = Math.max(0, Number(event.budget) || 0);
  const guests = Math.max(1, Number(event.guests) || 1);
  const budgetItems = event.budgetItems || [];
  const schedule = event.schedule || [];
  const checklist = event.checklist || [];
  const daysLeft = daysUntil(event.date);

  const totalEstimated = budgetItems.reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  const totalActual = budgetItems.reduce((s, b) => s + (Number(b.actual) || 0), 0);

  const risks = [];

  // 1. Budget Overspending
  if (totalEstimated > totalBudget || totalActual > totalBudget) {
    const overAmt = Math.max(totalEstimated - totalBudget, totalActual - totalBudget);
    risks.push({
      id: uid('rsk'),
      ruleKey: 'budget-overspend',
      category: 'Budget Overspending',
      title: `Budget Cap Exceeded by ${formatCurrency(overAmt, currency)}`,
      description: `Current ${totalActual > totalBudget ? 'actual spend' : 'estimated expenditure'} exceeds your ${formatCurrency(totalBudget, currency)} available budget.`,
      severity: 'High',
      probabilityNote: '100% (Active overrun observed in current budget figures)',
      impact: 'Funds will run out before all vendors and day-of needs are settled.',
      mitigation: `Trim non-essential categories by ${formatCurrency(overAmt, currency)} or increase total budget cap.`,
      detectedBy: "Devil's Advocate",
      status: 'Open',
    });
  }

  // 2. Schedule Conflicts
  const conflicts = detectScheduleConflicts(schedule);
  if (conflicts.length > 0) {
    risks.push({
      id: uid('rsk'),
      ruleKey: 'schedule-conflict',
      category: 'Schedule Conflicts',
      title: `${conflicts.length} Overlapping Time Slot(s) in Run-of-Show`,
      description: conflicts.map((c) => c.message).join(' '),
      severity: 'High',
      probabilityNote: '100% (Direct timestamp overlap in schedule)',
      impact: 'Teams, AV equipment, or spaces are double-booked, causing cascading delays.',
      mitigation: 'Open Smart Schedule and apply suggested non-overlapping time slots.',
      detectedBy: "Devil's Advocate",
      status: 'Open',
    });
  }

  // 3. Missing Preparation Tasks
  const hasAfterEvent = checklist.some(
    (c) => c.phase === 'After the Event' || c.phase === 'Post-Event'
  );
  const hasEventDay = checklist.some((c) => c.phase === 'Event Day');
  if (!hasAfterEvent || !hasEventDay || checklist.length < 4) {
    risks.push({
      id: uid('rsk'),
      ruleKey: 'missing-tasks',
      category: 'Missing Preparation Tasks',
      title: 'Incomplete Lifecycle Coverage in Preparation Checklist',
      description: !hasEventDay
        ? 'Checklist has no Event Day execution tasks.'
        : !hasAfterEvent
          ? 'Checklist is missing After the Event wrap-up & vendor settlement tasks.'
          : 'Checklist has fewer than 4 tasks for full coordination.',
      severity: 'Medium',
      probabilityNote: null,
      impact: 'Critical handoffs, equipment returns, or final vendor reconciliations may be forgotten.',
      mitigation: 'Add explicit Event Day and After the Event tasks in Smart Checklist.',
      detectedBy: "Devil's Advocate",
      status: 'Open',
    });
  }

  // 4. Unrealistic Deadlines
  const overdueTasks = checklist.filter(
    (c) => !c.completed && (Number(c.dueOffsetDays) || 0) > Math.max(0, daysLeft)
  );
  if (overdueTasks.length > 0) {
    risks.push({
      id: uid('rsk'),
      ruleKey: 'unrealistic-deadlines',
      category: 'Unrealistic Deadlines',
      title: `${overdueTasks.length} Task Deadline(s) Fall Before Today`,
      description: `Only ${Math.max(0, daysLeft)} day(s) remain until ${event.date}, but tasks like "${overdueTasks[0].title}" are scheduled for T-${overdueTasks[0].dueOffsetDays} days.`,
      severity: daysLeft <= 5 ? 'High' : 'Medium',
      probabilityNote: `100% (${overdueTasks.length} deadline(s) mathematically exceed T-${Math.max(0, daysLeft)}d remaining)`,
      impact: 'Standard vendor lead times are no longer achievable without rush coordination.',
      mitigation: 'Compress deadlines to immediate 48-hour parallel outreach and prioritize high-risk bookings.',
      detectedBy: "Devil's Advocate",
      status: 'Open',
    });
  }

  // 5. Insufficient Emergency Reserve
  const reserveAmt = budgetItems
    .filter((b) => normalizeCat(b.category) === 'Emergency Reserve')
    .reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  const reservePct = totalBudget > 0 ? Math.round((reserveAmt / totalBudget) * 100) : 0;
  if (reservePct < 5) {
    risks.push({
      id: uid('rsk'),
      ruleKey: 'low-reserve',
      category: 'Insufficient Emergency Reserve',
      title: `Emergency Reserve is Only ${reservePct}% (${formatCurrency(reserveAmt, currency)})`,
      description: `Recommended minimum reserve is 5–10% (${formatCurrency(Math.round(totalBudget * 0.08), currency)}) of total budget.`,
      severity: reserveAmt === 0 ? 'High' : 'Medium',
      probabilityNote: null,
      impact: 'Any surprise rental, weather fix, or extra guest cost will force an immediate budget overrun.',
      mitigation: 'Reallocate at least 8% of total budget into Emergency Reserve in the Budget Planner.',
      detectedBy: "Devil's Advocate",
      status: 'Open',
    });
  }

  // 6. Guest Capacity Problems
  const hasCheckinOrCrowdTask = checklist.some((c) =>
    /check-in|registration|crowd|capacity|seating|gate|qr/i.test(c.title)
  );
  if (guests >= 200 && !hasCheckinOrCrowdTask) {
    risks.push({
      id: uid('rsk'),
      ruleKey: 'guest-capacity',
      category: 'Guest Capacity Problems',
      title: `High Guest Volume (${guests} Guests) Without Explicit Entry/Capacity Task`,
      description: `Large gatherings (${guests} guests) require dedicated check-in lanes, seating maps, and fire-exit clearance.`,
      severity: 'Medium',
      probabilityNote: null,
      impact: 'Long entry queues, seating shortages, and crowd bottlenecks during peak arrival.',
      mitigation: 'Add a dedicated registration/capacity verification task and stagger arrival lanes.',
      detectedBy: "Devil's Advocate",
      status: 'Open',
    });
  }

  // 7. Missing Contingency Arrangements
  const hasContingencyPlan = checklist.some((c) =>
    /backup|contingency|rain|generator|emergency|fallback|reserve/i.test(c.title)
  );
  if (!hasContingencyPlan) {
    risks.push({
      id: uid('rsk'),
      ruleKey: 'missing-contingency',
      category: 'Missing Contingency Arrangements',
      title: 'No Explicit Backup / Contingency Protocol in Action Plan',
      description: 'No checklist task covers power backup, weather fallback, or emergency vendor replacement.',
      severity: 'Medium',
      probabilityNote: null,
      impact: 'Single points of failure (AV outage, rain, vendor no-show) could halt the event.',
      mitigation: 'Assign an Event Day backup kit & vendor fallback checklist task.',
      detectedBy: "Devil's Advocate",
      status: 'Open',
    });
  }

  // 8. Resource Shortages
  const foodAmt = budgetItems
    .filter((b) => normalizeCat(b.category) === 'Food and Catering')
    .reduce((s, b) => s + (Number(b.estimated) || 0), 0);
  const perGuestFood = Math.round(foodAmt / guests);
  if (foodAmt === 0 || perGuestFood < 120) {
    risks.push({
      id: uid('rsk'),
      ruleKey: 'resource-shortage',
      category: 'Resource Shortages',
      title:
        foodAmt === 0
          ? 'Zero Food & Catering Allocation for Guests'
          : `Low Per-Guest Catering Resource (${formatCurrency(perGuestFood, currency)}/guest)`,
      description:
        foodAmt === 0
          ? `No catering budget is allocated for ${guests} attendees.`
          : `At ${formatCurrency(perGuestFood, currency)} per guest for ${guests} attendees, food/beverage quantities may fall short.`,
      severity: foodAmt === 0 ? 'High' : 'Low',
      probabilityNote: null,
      impact: 'Insufficient refreshments or long serving shortages during hospitality windows.',
      mitigation: 'Allocate adequate per-guest catering funds or switch to controlled-portion snack boxes.',
      detectedBy: "Devil's Advocate",
      status: 'Open',
    });
  }

  return risks;
}

/**
 * WHAT-IF SIMULATOR
 * Calculates non-destructive impact across Schedule, Budget, and Checklist.
 * Returns a preview proposal that is ONLY applied if the user explicitly approves.
 */
export function simulateWhatIfScenario(event, scenarioId) {
  if (!event) return null;
  const currency = event.currency || 'INR';
  const guests = Math.max(1, Number(event.guests) || 1);
  const totalBudget = Math.max(500, Number(event.budget) || 50000);
  const budgetItems = (event.budgetItems || []).map((b) => ({ ...b }));
  const schedule = (event.schedule || []).map((s) => ({ ...s }));
  const checklist = (event.checklist || []).map((c) => ({ ...c }));

  if (scenarioId === 'extra_guests_50') {
    const newGuests = guests + 50;
    const foodItems = budgetItems.filter((b) => normalizeCat(b.category) === 'Food and Catering');
    const currentFood = foodItems.reduce((s, b) => s + (Number(b.estimated) || 0), 0);
    const perGuestFood = currentFood > 0 ? Math.round(currentFood / guests) : 250;
    const extraFoodCost = perGuestFood * 50;
    const extraOpsCost = 5000;
    const totalExtra = extraFoodCost + extraOpsCost;

    let reserveUsed = 0;
    const proposedBudget = budgetItems.map((b) => {
      const cat = normalizeCat(b.category);
      if (cat === 'Food and Catering' && foodItems[0]?.id === b.id) {
        return { ...b, estimated: (Number(b.estimated) || 0) + extraFoodCost };
      }
      if (cat === 'Miscellaneous') {
        return { ...b, estimated: (Number(b.estimated) || 0) + extraOpsCost };
      }
      if (cat === 'Emergency Reserve') {
        const available = Number(b.estimated) || 0;
        reserveUsed = Math.min(available, totalExtra);
        return { ...b, estimated: Math.max(0, available - reserveUsed) };
      }
      return b;
    });

    const newTotalEst = proposedBudget.reduce((s, b) => s + (Number(b.estimated) || 0), 0);
    const shortfall = Math.max(0, newTotalEst - totalBudget);

    const proposedSchedule = schedule.map((s) =>
      s.category === 'Catering' || s.category === 'Logistics'
        ? {
            ...s,
            notes: `${s.notes ? s.notes + ' ' : ''}[What-If +50 Guests: Add extra serving/check-in counter for ${newGuests} pax]`,
          }
        : s
    );

    const proposedChecklist = [
      {
        id: uid('chk'),
        title: `[Scenario +50 Guests] Increase catering portions & seating capacity from ${guests} to ${newGuests} guests`,
        phase: 'One Week Before',
        priority: 'High',
        status: 'Pending',
        owner: 'Hospitality Lead',
        dueOffsetDays: 5,
        completed: false,
      },
      ...checklist,
    ];

    return {
      scenarioId,
      title: 'What if 50 extra guests arrive?',
      explanation: `Adding 50 guests increases total attendance from ${guests} to ${newGuests} (+${Math.round((50 / guests) * 100)}%). At ${formatCurrency(perGuestFood, currency)}/guest for catering plus ${formatCurrency(extraOpsCost, currency)} seating/misc overhead, you need ${formatCurrency(totalExtra, currency)} extra.`,
      impacts: {
        budget: `Food & Misc rise by ${formatCurrency(totalExtra, currency)}. ${formatCurrency(reserveUsed, currency)} absorbed from Emergency Reserve; ${shortfall > 0 ? `remaining ${formatCurrency(shortfall, currency)} exceeds cap unless budget increases.` : 'fits inside current total cap.'}`,
        schedule: 'Check-in and Catering windows require an additional counter/lane to prevent queue delays.',
        checklist: `Added 1 High-Priority capacity & catering expansion task for ${newGuests} guests.`,
      },
      proposedPatch: {
        guests: newGuests,
        budgetItems: proposedBudget,
        schedule: proposedSchedule,
        checklist: proposedChecklist,
      },
    };
  }

  if (scenarioId === 'budget_cut_20') {
    const newBudget = Math.round(totalBudget * 0.8);
    const cutAmount = totalBudget - newBudget;
    const scale = 0.8;

    const proposedBudget = budgetItems.map((b) => {
      if (normalizeCat(b.category) === 'Emergency Reserve') {
        // Keep at least 8% of new budget in reserve
        return { ...b, estimated: Math.round(newBudget * 0.08) };
      }
      return { ...b, estimated: Math.round((Number(b.estimated) || 0) * scale) };
    });

    const proposedChecklist = [
      {
        id: uid('chk'),
        title: `[Scenario -20% Budget] Renegotiate decor & entertainment packages to stay under ${formatCurrency(newBudget, currency)}`,
        phase: 'Before the Event',
        priority: 'High',
        status: 'Pending',
        owner: 'Finance Lead',
        dueOffsetDays: 10,
        completed: false,
      },
      ...checklist,
    ];

    return {
      scenarioId,
      title: 'What if the budget decreases by 20%?',
      explanation: `A 20% cut lowers your available cap from ${formatCurrency(totalBudget, currency)} to ${formatCurrency(newBudget, currency)} (a ${formatCurrency(cutAmount, currency)} reduction).`,
      impacts: {
        budget: `All discretionary categories scaled by 20% to fit ${formatCurrency(newBudget, currency)}, while protecting an 8% (${formatCurrency(Math.round(newBudget * 0.08), currency)}) Emergency Reserve.`,
        schedule: 'Core run-of-show timing remains intact; focus production on high-impact moments only.',
        checklist: 'Added 1 High-Priority vendor renegotiation task.',
      },
      proposedPatch: {
        budget: newBudget,
        budgetItems: proposedBudget,
        schedule,
        checklist: proposedChecklist,
      },
    };
  }

  if (scenarioId === 'venue_unavailable') {
    const proposedSchedule = schedule.map((s) => ({
      ...s,
      location: s.location.replace(event.venue || 'Venue', 'Backup Venue (TBD)'),
      notes: `${s.notes ? s.notes + ' ' : ''}[Venue Relocation: Verify power, AV & parking at backup site]`,
    }));

    const proposedBudget = budgetItems.map((b) =>
      normalizeCat(b.category) === 'Transportation'
        ? { ...b, estimated: (Number(b.estimated) || 0) + 10000 }
        : b
    );

    const proposedChecklist = [
      {
        id: uid('chk'),
        title: `[URGENT: Venue Unavailable] Shortlist & lock backup venue for ${guests} guests within 24 hours`,
        phase: 'Before the Event',
        priority: 'High',
        status: 'Pending',
        owner: 'Ops Lead',
        dueOffsetDays: 7,
        completed: false,
      },
      {
        id: uid('chk'),
        title: '[Venue Relocation] Broadcast updated venue pin & shuttle details to all guests and vendors',
        phase: 'One Day Before',
        priority: 'High',
        status: 'Pending',
        owner: 'Coordinator',
        dueOffsetDays: 1,
        completed: false,
      },
      ...checklist,
    ];

    return {
      scenarioId,
      title: 'What if the venue becomes unavailable?',
      explanation: `Losing "${event.venue || 'Primary Venue'}" impacts every schedule location, vendor delivery address, and guest transport plan.`,
      impacts: {
        budget: `Added ${formatCurrency(10000, currency)} to Transportation for guest/crew shuttles & emergency signage.`,
        schedule: `Updated all ${proposedSchedule.length} schedule locations to "Backup Venue (TBD)" with relocation checks.`,
        checklist: 'Added 2 High-Priority tasks: 24-hour backup venue lock and guest/vendor address broadcast.',
      },
      proposedPatch: {
        venue: `Backup Venue (Replacing ${event.venue || 'Primary'})`,
        budgetItems: proposedBudget,
        schedule: proposedSchedule,
        checklist: proposedChecklist,
      },
    };
  }

  if (scenarioId === 'delay_1h') {
    const proposedSchedule = schedule.map((s) => ({
      ...s,
      startTime: minutesToTime(timeToMinutes(s.startTime) + 60),
      endTime: minutesToTime(timeToMinutes(s.endTime) + 60),
      notes: `${s.notes ? s.notes + ' ' : ''}[Shifted +1 hr]`,
    }));

    const lastEnd = proposedSchedule.length
      ? proposedSchedule[proposedSchedule.length - 1].endTime
      : '20:00';
    const crossesLateCurfew = timeToMinutes(lastEnd) >= 22 * 60;

    const proposedChecklist = [
      {
        id: uid('chk'),
        title: `[1-Hour Delay] Notify catering warmers, AV crew & guests of +60 min shift (new end: ${lastEnd})`,
        phase: 'Event Day',
        priority: 'High',
        status: 'Pending',
        owner: 'Event Director',
        dueOffsetDays: 0,
        completed: false,
      },
      ...checklist,
    ];

    return {
      scenarioId,
      title: 'What if the event gets delayed by one hour?',
      explanation: `Shifting the entire run-of-show by +60 minutes moves your final wrap-up to ${lastEnd}. ${crossesLateCurfew ? 'Warning: This pushes past 22:00, risking venue curfew or overtime charges.' : 'This remains within standard evening hours.'}`,
      impacts: {
        budget: crossesLateCurfew
          ? 'Potential venue/AV overtime risk after 22:00 — verify Emergency Reserve coverage.'
          : 'No immediate budget increase if vendors are notified 2+ hours ahead.',
        schedule: `All ${proposedSchedule.length} activities shifted forward by +1 hour (ending at ${lastEnd}).`,
        checklist: 'Added 1 High-Priority Event Day notification task for catering & AV sync.',
      },
      proposedPatch: {
        startTime: minutesToTime(timeToMinutes(event.startTime || '10:00') + 60),
        endTime: lastEnd,
        schedule: proposedSchedule,
        checklist: proposedChecklist,
      },
    };
  }

  return null;
}
