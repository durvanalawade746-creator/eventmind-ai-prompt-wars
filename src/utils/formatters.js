export const CURRENCIES = {
  USD: { symbol: '$', code: 'USD', locale: 'en-US' },
  INR: { symbol: '₹', code: 'INR', locale: 'en-IN' },
  EUR: { symbol: '€', code: 'EUR', locale: 'en-IE' },
  GBP: { symbol: '£', code: 'GBP', locale: 'en-GB' },
};

export function formatCurrency(amount, currencyCode = 'USD') {
  const cfg = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const num = Number(amount) || 0;
  return new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: cfg.code,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(dateStr) {
  if (!dateStr) return 'TBD';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function daysUntil(dateStr) {
  if (!dateStr) return 30;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 30;
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

export function timeToMinutes(timeStr) {
  if (!timeStr || !timeStr.includes(':')) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMinutes) {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function detectScheduleConflicts(schedule = []) {
  const sorted = [...schedule].sort(
    (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
  );
  const conflicts = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const curr = sorted[i];
    const next = sorted[i + 1];
    const currEnd = timeToMinutes(curr.endTime);
    const nextStart = timeToMinutes(next.startTime);
    if (currEnd > nextStart) {
      conflicts.push({
        firstId: curr.id,
        secondId: next.id,
        message: `"${curr.title}" (${curr.endTime}) overlaps with "${next.title}" (${next.startTime}).`,
      });
    }
  }
  return conflicts;
}

export function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`;
}

export const EVENT_TYPES = [
  {
    id: 'college-fest',
    label: 'College Fest',
    tagline: 'Multi-stage campus festival, hackathons & concerts',
    defaultBudget: 250000,
    defaultGuests: 500,
    accent: 'from-violet-500 to-fuchsia-500',
  },
  {
    id: 'birthday',
    label: 'Birthday',
    tagline: 'Curated celebration, catering, entertainment & decor',
    defaultBudget: 60000,
    defaultGuests: 50,
    accent: 'from-pink-500 to-violet-500',
  },
  {
    id: 'wedding',
    label: 'Wedding',
    tagline: 'Ceremony, reception, vendor coordination & hospitality',
    defaultBudget: 800000,
    defaultGuests: 250,
    accent: 'from-amber-400 to-rose-500',
  },
  {
    id: 'workshop',
    label: 'Workshop',
    tagline: 'Hands-on technical or creative training session',
    defaultBudget: 75000,
    defaultGuests: 60,
    accent: 'from-cyan-500 to-blue-500',
  },
  {
    id: 'seminar',
    label: 'Seminar',
    tagline: 'Keynote speakers, panels, networking & AV production',
    defaultBudget: 150000,
    defaultGuests: 150,
    accent: 'from-emerald-400 to-cyan-500',
  },
  {
    id: 'conference',
    label: 'Conference',
    tagline: 'Multi-track summit, booths, keynotes & hospitality',
    defaultBudget: 400000,
    defaultGuests: 300,
    accent: 'from-blue-500 to-violet-500',
  },
  {
    id: 'other',
    label: 'Other',
    tagline: 'Tailored blueprint for launches, meetups, or galas',
    defaultBudget: 120000,
    defaultGuests: 100,
    accent: 'from-indigo-400 to-cyan-400',
  },
];

export function getEventTypeMeta(typeId) {
  return EVENT_TYPES.find((t) => t.id === typeId) || EVENT_TYPES[6];
}
