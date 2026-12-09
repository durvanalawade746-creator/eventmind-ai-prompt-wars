import {
  daysUntil,
  formatCurrency,
  getEventTypeMeta,
  minutesToTime,
  timeToMinutes,
} from '../utils/formatters.js';
import { validateMastermindOutput } from './schemas.js';

const CATEGORY_TEMPLATES = {
  'college-fest': [
    { category: 'Venue', ratio: 0.16, rationale: 'Campus grounds, permissions & utility hookups' },
    { category: 'Food', ratio: 0.24, rationale: 'Student hospitality, food stalls & hydration' },
    { category: 'Decoration', ratio: 0.12, rationale: 'Theme stage design, signage & photo zones' },
    { category: 'Entertainment', ratio: 0.34, rationale: 'Sound, lighting, performers & stage tech' },
    { category: 'Emergency Reserve', ratio: 0.14, rationale: 'Generator backup, weather & overrun shield' },
  ],
  birthday: [
    { category: 'Venue', ratio: 0.22, rationale: 'Party space booking & setup window' },
    { category: 'Food', ratio: 0.36, rationale: 'Custom menu, beverages & celebration cake' },
    { category: 'Decoration', ratio: 0.18, rationale: 'Themed decor, balloons & ambient lighting' },
    { category: 'Entertainment', ratio: 0.14, rationale: 'Music, host games & photography' },
    { category: 'Emergency Reserve', ratio: 0.1, rationale: 'Last-minute guest or vendor buffer' },
  ],
  wedding: [
    { category: 'Venue', ratio: 0.28, rationale: 'Ceremony + reception hall & rain backup' },
    { category: 'Food', ratio: 0.34, rationale: 'Multi-course catering, beverages & staff' },
    { category: 'Decoration', ratio: 0.18, rationale: 'Floral mandap, table styling & lighting' },
    { category: 'Entertainment', ratio: 0.1, rationale: 'Acoustic musicians, DJ & sound rig' },
    { category: 'Emergency Reserve', ratio: 0.1, rationale: 'Overtime & weather protection fund' },
  ],
  workshop: [
    { category: 'Venue', ratio: 0.24, rationale: 'Training lab, seating & high-speed Wi-Fi' },
    { category: 'Food', ratio: 0.28, rationale: 'Tea/coffee breaks & working lunch' },
    { category: 'Decoration', ratio: 0.08, rationale: 'Branded standees & directional signage' },
    { category: 'Entertainment', ratio: 0.28, rationale: 'AV projectors, mics & demo prizes' },
    { category: 'Emergency Reserve', ratio: 0.12, rationale: 'Backup router, cables & contingency' },
  ],
  seminar: [
    { category: 'Venue', ratio: 0.26, rationale: 'Auditorium & speaker green room' },
    { category: 'Food', ratio: 0.24, rationale: 'Executive refreshments & networking lunch' },
    { category: 'Decoration', ratio: 0.1, rationale: 'Stage backdrop & podium branding' },
    { category: 'Entertainment', ratio: 0.28, rationale: 'AV production, recording & speaker tech' },
    { category: 'Emergency Reserve', ratio: 0.12, rationale: 'AV redundancy & rush print shield' },
  ],
  conference: [
    { category: 'Venue', ratio: 0.26, rationale: 'Plenary hall, breakout rooms & expo lobby' },
    { category: 'Food', ratio: 0.26, rationale: 'All-day delegate catering & coffee bars' },
    { category: 'Decoration', ratio: 0.1, rationale: 'Expo booths, wayfinding & stage LED' },
    { category: 'Entertainment', ratio: 0.26, rationale: 'Multi-room AV, livestream & gala act' },
    { category: 'Emergency Reserve', ratio: 0.12, rationale: 'Multi-track contingency & overtime' },
  ],
  other: [
    { category: 'Venue', ratio: 0.24, rationale: 'Primary venue booking & permits' },
    { category: 'Food', ratio: 0.26, rationale: 'Guest catering & beverage stations' },
    { category: 'Decoration', ratio: 0.12, rationale: 'Theme styling & event signage' },
    { category: 'Entertainment', ratio: 0.26, rationale: 'AV, sound & featured program' },
    { category: 'Emergency Reserve', ratio: 0.12, rationale: 'Contingency & rush buffer' },
  ],
};

/**
 * AGENT 1: MASTERMIND — Strategic Planner
 * Independent module designed for easy swap to live LLM API calls.
 */
export function computeMastermindPlan(
  eventInput,
  feedbackFromAuditor = [],
  previousPlan = null
) {

  const typeKey = eventInput.type === 'custom' ? 'other' : eventInput.type;
  const typeMeta = getEventTypeMeta(typeKey);
  const displayType =
    typeKey === 'other' && eventInput.customTypeName?.trim()
      ? eventInput.customTypeName.trim()
      : typeMeta.label;

  const venue = (eventInput.venue || 'Primary Venue').trim();
  const guests = Math.max(5, Number(eventInput.guests) || 50);
  const budget = Math.max(500, Number(eventInput.budget) || 50000);
  const currency = eventInput.currency || 'INR';
  const req = eventInput.requirements || {};
  const leadDays = Math.max(1, daysUntil(eventInput.date));

  const hasDeadlineFeedback = feedbackFromAuditor.some((f) => f.type === 'UNREALISTIC_DEADLINE');
  const clampDeadline = (idealDays) =>
    hasDeadlineFeedback ? Math.min(idealDays, Math.max(0, leadDays - 1)) : idealDays;

  // Build strategic tasks with priorities, deadlines, and dependencies
  const tasks = [
    {
      id: 'T1',
      title: `Lock venue capacity (${guests} guests) & permits at ${venue}`,
      priority: 'High',
      deadlineDaysBefore: clampDeadline(21),
      dependencies: [],
      category: 'Venue',
    },
    {
      id: 'T2',
      title: req.food
        ? `Finalize catering menu ("${req.food}") for ${guests} guests`
        : `Finalize food & beverage menu for ${guests} guests`,
      priority: 'High',
      deadlineDaysBefore: clampDeadline(14),
      dependencies: ['T1'],
      category: 'Food',
    },
    {
      id: 'T3',
      title: req.decoration
        ? `Design "${req.theme || displayType}" decor plan: ${req.decoration}`
        : `Design "${req.theme || displayType}" venue decoration layout`,
      priority: 'Medium',
      deadlineDaysBefore: clampDeadline(10),
      dependencies: ['T1'],
      category: 'Decoration',
    },
    {
      id: 'T4',
      title: req.entertainment
        ? `Book & confirm tech rider for entertainment: ${req.entertainment}`
        : `Book AV production & entertainment crew`,
      priority: 'High',
      deadlineDaysBefore: clampDeadline(12),
      dependencies: ['T1'],
      category: 'Entertainment',
    },
    ...(req.activities
      ? [
          {
            id: 'T5',
            title: `Coordinate logistics & schedule for special activities: ${req.activities}`,
            priority: 'Medium',
            deadlineDaysBefore: clampDeadline(7),
            dependencies: ['T1', 'T4'],
            category: 'Operations',
          },
        ]
      : []),
    {
      id: 'T6',
      title: `Publish unified run-of-show (${eventInput.startTime || '10:00'}–${eventInput.endTime || '18:00'}) & emergency reserve protocol`,
      priority: 'High',
      deadlineDaysBefore: clampDeadline(3),
      dependencies: req.activities ? ['T2', 'T3', 'T4', 'T5'] : ['T2', 'T3', 'T4'],
      category: 'Emergency Reserve',
    },
  ];

  // If auditor flagged missing tasks for specific instructions, inject one
  if (
    req.instructions &&
    feedbackFromAuditor.some((f) => f.type === 'MISSING_TASK') &&
    !tasks.some((t) => t.id === 'T7')
  ) {
    tasks.push({
      id: 'T7',
      title: `Execute special organizer instruction: ${req.instructions}`,
      priority: 'High',
      deadlineDaysBefore: clampDeadline(2),
      dependencies: ['T1'],
      category: 'Operations',
    });
  }

  // Initial Schedule outline inside exact user startTime - endTime window
  const startMins = timeToMinutes(eventInput.startTime || '10:00');
  let endMins = timeToMinutes(eventInput.endTime || '18:00');
  if (endMins <= startMins) endMins = startMins + 240;
  const span = endMins - startMins;

  const initialSchedule = [
    {
      blockId: 'M1',
      startTime: minutesToTime(startMins),
      endTime: minutesToTime(startMins + Math.round(span * 0.14)),
      title: `Venue Setup & Decor Staging (${req.theme || displayType})`,
      phase: 'Opening Ops',
    },
    {
      blockId: 'M2',
      startTime: minutesToTime(startMins + Math.round(span * 0.14)),
      endTime: minutesToTime(startMins + Math.round(span * 0.36)),
      title: `Guest Welcome & Opening Session`,
      phase: 'Kickoff',
    },
    {
      blockId: 'M3',
      startTime: minutesToTime(startMins + Math.round(span * 0.36)),
      endTime: minutesToTime(startMins + Math.round(span * 0.62)),
      title: req.activities ? `Special Activities: ${req.activities}` : `Core Featured Program`,
      phase: 'Core Program',
    },
    {
      blockId: 'M4',
      startTime: minutesToTime(startMins + Math.round(span * 0.62)),
      endTime: minutesToTime(startMins + Math.round(span * 0.8)),
      title: req.food ? `Catering: ${req.food}` : `Food & Refreshment Window`,
      phase: 'Hospitality',
    },
    {
      blockId: 'M5',
      startTime: minutesToTime(startMins + Math.round(span * 0.8)),
      endTime: minutesToTime(endMins),
      title: req.entertainment ? `Entertainment Finale: ${req.entertainment}` : `Closing Showcase`,
      phase: 'Finale',
    },
  ];

  const categories = (CATEGORY_TEMPLATES[typeKey] || CATEGORY_TEMPLATES.other).map((c) => ({
    ...c,
    suggestedCeiling: Math.round(budget * c.ratio),
  }));

  const output = {
    agent: 'mastermind',
    role: 'Strategic Planner',
    executionMode: 'deterministic-demo',
    revisedFromPrevious: Boolean(previousPlan && feedbackFromAuditor.length > 0),
    strategySummary: previousPlan && feedbackFromAuditor.length > 0
      ? `Revised strategic plan for "${eventInput.title}" (${displayType}) — compressed task deadlines within ${leadDays}-day lead time and ensured full requirement coverage.`
      : `Strategic blueprint for "${eventInput.title}" (${displayType}) serving ${guests} guests at ${venue} on ${eventInput.date} (${eventInput.startTime || '10:00'}–${eventInput.endTime || '18:00'}) within ${formatCurrency(budget, currency)}.`,
    tasks,
    initialSchedule,
    budgetCategories: categories,
  };

  const validation = validateMastermindOutput(output);
  if (!validation.valid) {
    throw new Error(`Mastermind JSON validation failed: ${validation.errors.join(' ')}`);
  }

  return output;
}

export async function runMastermindAgent(
  eventInput,
  feedbackFromAuditor = [],
  previousPlan = null,
  options = {}
) {
  const { delayMs = 450 } = options;
  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return computeMastermindPlan(eventInput, feedbackFromAuditor, previousPlan);
}
