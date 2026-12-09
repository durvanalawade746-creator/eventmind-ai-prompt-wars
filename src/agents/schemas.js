/**
 * Structured JSON Schema Validators for EVENTMIND AI Agents.
 * Ensures every agent produces strictly typed, non-empty JSON before rendering or downstream handoff.
 */

export function validateMastermindOutput(data) {
  const errors = [];
  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['Mastermind output must be a JSON object.'] };
  }
  if (!data.strategySummary || typeof data.strategySummary !== 'string') {
    errors.push('Missing strategySummary.');
  }
  if (!Array.isArray(data.tasks) || data.tasks.length === 0) {
    errors.push('Mastermind tasks array must contain at least 1 task.');
  } else {
    data.tasks.forEach((t, idx) => {
      if (!t.id || !t.title || !t.priority || typeof t.deadlineDaysBefore !== 'number') {
        errors.push(`Task at index ${idx} is missing required fields (id, title, priority, deadlineDaysBefore).`);
      }
      if (!Array.isArray(t.dependencies)) {
        errors.push(`Task "${t.title || idx}" must include a dependencies array.`);
      }
    });
  }
  if (!Array.isArray(data.initialSchedule) || data.initialSchedule.length === 0) {
    errors.push('Mastermind initialSchedule must contain at least 1 block.');
  }
  if (!Array.isArray(data.budgetCategories) || data.budgetCategories.length === 0) {
    errors.push('Mastermind budgetCategories must contain at least 1 category.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateWorkhorseOutput(data) {
  const errors = [];
  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['Workhorse output must be a JSON object.'] };
  }
  if (!Array.isArray(data.completedTasks) || data.completedTasks.length === 0) {
    errors.push('Workhorse completedTasks must be a non-empty array.');
  }
  if (!Array.isArray(data.timetable) || data.timetable.length === 0) {
    errors.push('Workhorse timetable must be a non-empty array.');
  }
  if (!Array.isArray(data.budgetAllocations) || data.budgetAllocations.length === 0) {
    errors.push('Workhorse budgetAllocations must be a non-empty array.');
  }
  if (!Array.isArray(data.checklist) || data.checklist.length === 0) {
    errors.push('Workhorse checklist must be a non-empty array.');
  }
  if (!Array.isArray(data.alternatives)) {
    errors.push('Workhorse alternatives must be an array.');
  }
  if (typeof data.totalCalculatedCost !== 'number' || Number.isNaN(data.totalCalculatedCost)) {
    errors.push('Workhorse totalCalculatedCost must be a valid number.');
  }
  return { valid: errors.length === 0, errors };
}

export function validateAdvocateOutput(data) {
  const errors = [];
  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ["Devil's Advocate output must be a JSON object."] };
  }
  if (data.auditStatus !== 'Approved' && data.auditStatus !== 'Rejected') {
    errors.push('auditStatus must be "Approved" or "Rejected".');
  }
  if (!Array.isArray(data.errors)) {
    errors.push('errors must be an array.');
  } else {
    data.errors.forEach((err, idx) => {
      if (!err.severity || !err.message || !err.suggestedCorrection || !err.responsibleAgent) {
        errors.push(`Audit error at index ${idx} is missing severity, responsibleAgent, message, or suggestedCorrection.`);
      }
    });
  }
  if (typeof data.approved !== 'boolean') {
    errors.push('approved must be a boolean.');
  }
  return { valid: errors.length === 0, errors };
}
