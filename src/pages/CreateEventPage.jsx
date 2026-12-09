import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { ErrorBanner } from '../components/ui/StateViews';
import { EVENT_TYPES, formatCurrency, getEventTypeMeta, timeToMinutes } from '../utils/formatters';

const DRAFT_STORAGE_KEY = 'eventmind_create_draft_v1';

const STEPS = [
  { id: 1, title: 'Event Details', subtitle: 'Format, timing & venue' },
  { id: 2, title: 'Budget (₹)', subtitle: 'Cap & category splits' },
  { id: 3, title: 'Requirements', subtitle: 'Theme, food & activities' },
  { id: 4, title: 'Generate Plan', subtitle: 'Review & assemble AI' },
];

function computeDefaultPreferences(totalBudget, typeId) {
  const b = Math.max(500, Number(totalBudget) || 100000);
  const weightMap = {
    'college-fest': [0.16, 0.24, 0.12, 0.34, 0.14],
    birthday: [0.22, 0.36, 0.18, 0.14, 0.1],
    wedding: [0.28, 0.34, 0.18, 0.1, 0.1],
    workshop: [0.24, 0.28, 0.08, 0.28, 0.12],
    seminar: [0.26, 0.24, 0.1, 0.28, 0.12],
    conference: [0.26, 0.26, 0.1, 0.26, 0.12],
    other: [0.24, 0.26, 0.12, 0.26, 0.12],
  };
  const [v, f, d, e] = weightMap[typeId] || weightMap.other;
  const venue = Math.round((b * v) / 100) * 100;
  const food = Math.round((b * f) / 100) * 100;
  const decoration = Math.round((b * d) / 100) * 100;
  const entertainment = Math.round((b * e) / 100) * 100;
  const emergencyReserve = Math.max(0, b - (venue + food + decoration + entertainment));
  return { venue, food, decoration, entertainment, emergencyReserve };
}

function getInitialForm(preselectedType) {
  const type = preselectedType || 'college-fest';
  const meta = getEventTypeMeta(type);
  const prefs = computeDefaultPreferences(meta.defaultBudget, type);
  return {
    title: '',
    type,
    customTypeName: '',
    date: '2026-12-28',
    startTime: '10:00',
    endTime: '18:00',
    venue: '',
    guests: meta.defaultGuests,
    budget: meta.defaultBudget,
    budgetPreferences: prefs,
    requirements: {
      theme: '',
      food: '',
      decoration: '',
      entertainment: '',
      activities: '',
      instructions: '',
    },
  };
}

export function CreateEventPage({ preselectedType }) {
  const { createEventWithAgents, isGenerating, setActivePage, settings } = useEvents();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved && !preselectedType) {
        return { ...getInitialForm(null), ...JSON.parse(saved) };
      }
    } catch {
      // ignore draft parse errors
    }
    return getInitialForm(preselectedType);
  });

  const [errors, setErrors] = useState({});
  const [bannerError, setBannerError] = useState('');
  const [agentPhaseIdx, setAgentPhaseIdx] = useState(0);

  // Persist user draft inputs on every edit
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore storage errors
    }
  }, [form]);

  // Apply preselected type if triggered from Landing Page
  useEffect(() => {
    if (preselectedType) {
      const meta = getEventTypeMeta(preselectedType);
      setForm((prev) => ({
        ...prev,
        type: preselectedType,
        budget: meta.defaultBudget,
        guests: meta.defaultGuests,
        budgetPreferences: computeDefaultPreferences(meta.defaultBudget, preselectedType),
      }));
      setStep(1);
    }
  }, [preselectedType]);

  const handleTypeSelect = (typeId) => {
    const meta = getEventTypeMeta(typeId);
    setForm((prev) => ({
      ...prev,
      type: typeId,
      budget: meta.defaultBudget,
      guests: meta.defaultGuests,
      budgetPreferences: computeDefaultPreferences(meta.defaultBudget, typeId),
    }));
  };

  const updateBudgetPref = (field, val) => {
    setForm((prev) => ({
      ...prev,
      budgetPreferences: {
        ...prev.budgetPreferences,
        [field]: val === '' ? '' : Math.max(0, Number(val) || 0),
      },
    }));
  };

  const updateRequirement = (field, val) => {
    setForm((prev) => ({
      ...prev,
      requirements: {
        ...prev.requirements,
        [field]: val,
      },
    }));
  };

  const autoDistributeBudget = () => {
    setForm((prev) => ({
      ...prev,
      budgetPreferences: computeDefaultPreferences(prev.budget, prev.type),
    }));
  };

  const validateStep = (targetStep) => {
    const nextErrors = {};
    if (targetStep === 1) {
      if (!form.title.trim()) nextErrors.title = 'Event name is required.';
      if (form.type === 'other' && !form.customTypeName.trim()) {
        nextErrors.customTypeName = 'Please specify your custom event type.';
      }
      if (!form.date) nextErrors.date = 'Event date is required.';
      if (!form.startTime) nextErrors.startTime = 'Start time is required.';
      if (!form.endTime) nextErrors.endTime = 'End time is required.';
      if (
        form.startTime &&
        form.endTime &&
        timeToMinutes(form.endTime) <= timeToMinutes(form.startTime)
      ) {
        nextErrors.endTime = 'End time must be after start time.';
      }
      if (!form.venue.trim()) nextErrors.venue = 'Venue is required.';
      if (!form.guests || Number(form.guests) < 5) {
        nextErrors.guests = 'Enter at least 5 guests.';
      }
    }

    if (targetStep === 2) {
      if (!form.budget || Number(form.budget) < 500) {
        nextErrors.budget = 'Total budget must be at least ₹500.';
      }
      const prefs = form.budgetPreferences;
      ['venue', 'food', 'decoration', 'entertainment', 'emergencyReserve'].forEach((k) => {
        if (prefs[k] === '' || Number(prefs[k]) < 0 || Number.isNaN(Number(prefs[k]))) {
          nextErrors[k] = 'Enter a valid non-negative ₹ amount.';
        }
      });
    }

    if (targetStep === 3) {
      if (!form.requirements.theme.trim()) {
        nextErrors.theme = 'Please enter an event theme or style.';
      }
      if (!form.requirements.food.trim()) {
        nextErrors.food = 'Please specify food/catering requirements.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    setBannerError('');
    if (validateStep(step)) {
      setStep((s) => Math.min(4, s + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setBannerError('Please complete the highlighted fields before continuing.');
    }
  };

  const handleBack = () => {
    setBannerError('');
    setErrors({});
    setStep((s) => Math.max(1, s - 1));
  };

  const handleAssembleTeam = async () => {
    setBannerError('');
    for (const s of [1, 2, 3]) {
      if (!validateStep(s)) {
        setStep(s);
        setBannerError(`Please fix validation errors in Step ${s} before assembling your AI team.`);
        return;
      }
    }

    setAgentPhaseIdx(0);
    const interval = setInterval(() => {
      setAgentPhaseIdx((prev) => Math.min(prev + 1, 3));
    }, 320);

    try {
      await createEventWithAgents({
        ...form,
        title: form.title.trim(),
        venue: form.venue.trim(),
        currency: 'INR',
      });
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setActivePage('collaboration');
    } catch (err) {
      setBannerError(err.message || 'Failed to assemble AI team.');
    } finally {
      clearInterval(interval);
    }
  };

  const prefs = form.budgetPreferences;
  const allocatedSum =
    (Number(prefs.venue) || 0) +
    (Number(prefs.food) || 0) +
    (Number(prefs.decoration) || 0) +
    (Number(prefs.entertainment) || 0) +
    (Number(prefs.emergencyReserve) || 0);
  const totalBudgetNum = Number(form.budget) || 0;
  const allocationDiff = totalBudgetNum - allocatedSum;

  const activeTypeMeta = getEventTypeMeta(form.type);
  const displayType =
    form.type === 'other' && form.customTypeName.trim()
      ? form.customTypeName.trim()
      : activeTypeMeta.label;

  // Professional multi-agent loading view
  if (isGenerating) {
    const phases = [
      {
        agent: 'Mastermind',
        icon: Bot,
        color: 'text-violet-300 border-violet-400/40 bg-violet-500/15',
        text: `Designing ${displayType} strategy for "${form.title}" (${form.guests} guests at ${form.venue})...`,
      },
      {
        agent: 'Workhorse',
        icon: Wrench,
        color: 'text-cyan-300 border-cyan-400/40 bg-cyan-500/15',
        text: `Generating ${form.startTime}–${form.endTime} schedule, ₹${totalBudgetNum.toLocaleString('en-IN')} budget ledger & checklists...`,
      },
      {
        agent: "Devil's Advocate",
        icon: ShieldAlert,
        color: 'text-rose-300 border-rose-400/40 bg-rose-500/15',
        text: `Stress-testing ${form.requirements.food || 'catering'}, venue capacity, and emergency reserve...`,
      },
      {
        agent: 'Consensus Engine',
        icon: CheckCircle2,
        color: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15',
        text: 'Applying final revisions and certifying your approved event plan...',
      },
    ];

    return (
      <div className="max-w-3xl mx-auto py-10">
        <div className="glass-card rounded-3xl p-8 sm:p-10 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-6">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-cyan-300 mb-3">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
                Assembling Your AI Team
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {form.title || 'Orchestrating Event'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {displayType} · {form.date} · {form.guests} Guests ·{' '}
                {formatCurrency(totalBudgetNum, 'INR')}
              </p>
            </div>

            <div className="space-y-3">
              {phases.map((p, idx) => {
                const Icon = p.icon;
                const active = idx === agentPhaseIdx;
                const done = idx < agentPhaseIdx;
                return (
                  <div
                    key={p.agent}
                    className={`flex items-center gap-4 p-4 rounded-2xl border transition-all duration-300 ${
                      active
                        ? 'bg-navy-950/90 border-cyan-400/50 shadow-[0_0_24px_rgba(6,182,212,0.14)]'
                        : done
                          ? 'bg-navy-950/60 border-emerald-400/30 opacity-85'
                          : 'bg-navy-950/30 border-white/5 opacity-45'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${p.color}`}>
                      <Icon className={`w-5 h-5 ${active ? 'animate-pulse' : ''}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-display font-bold text-sm text-white flex items-center gap-2">
                        {p.agent}
                        {done && (
                          <span className="text-[10px] font-mono text-emerald-400">COMPLETE</span>
                        )}
                        {active && (
                          <span className="text-[10px] font-mono text-cyan-300 animate-pulse">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-300 truncate sm:whitespace-normal">{p.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="w-full h-2 rounded-full bg-navy-950 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${((agentPhaseIdx + 1) / phases.length) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Progress Stepper */}
      <div className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Create New Event
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Complete all 4 steps so Mastermind, Workhorse, and Devil&apos;s Advocate tailor every
              detail to your inputs.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start">
            <button
              type="button"
              onClick={() => {
                setForm({
                  title: 'PromptWars College Fest 2026',
                  type: 'college-fest',
                  customTypeName: '',
                  date: '2026-12-28',
                  startTime: '09:00',
                  endTime: '20:00',
                  venue: 'Main Campus Auditorium',
                  guests: 200,
                  budget: 50000,
                  budgetPreferences: {
                    venue: 8000,
                    food: 15000,
                    decoration: 6000,
                    entertainment: 15000,
                    emergencyReserve: 6000,
                  },
                  requirements: {
                    theme: 'Cyber-Neon Tech & Music',
                    food: 'Veg Street Food Stalls & Hydration',
                    decoration: 'LED Stage Backdrop & Welcome Arch',
                    entertainment: 'College Band + DJ Night Finale',
                    activities: '6-Hour Hackathon & Tech Quiz',
                    instructions: 'Keep emergency exit lanes clear and verify generator backup.',
                  },
                });
                setErrors({});
                setBannerError('');
              }}
              className="btn-secondary !py-1.5 !px-3 text-xs border-amber-400/35 text-amber-200"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Fill Hackathon Demo (₹50,000 · 200 Guests)
            </button>
            <span className="text-xs font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-400/25 px-3 py-1 rounded-full">
              Step {step} of 4
            </span>
          </div>
        </div>

        {/* Visual Stepper */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {STEPS.map((s) => {
            const isCurrent = s.id === step;
            const isDone = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id < step) {
                    setStep(s.id);
                    setBannerError('');
                  } else if (s.id === step + 1 && validateStep(step)) {
                    setStep(s.id);
                    setBannerError('');
                  }
                }}
                className={`flex items-center gap-3 p-3 rounded-xl border text-left transition ${
                  isCurrent
                    ? 'bg-gradient-to-r from-violet-600/25 to-cyan-500/15 border-cyan-400/60 shadow-lg'
                    : isDone
                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                      : 'bg-navy-950/60 border-white/10 text-slate-400'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                    isCurrent
                      ? 'bg-cyan-400 text-navy-950'
                      : isDone
                        ? 'bg-emerald-500 text-navy-950'
                        : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {isDone ? <Check className="w-4 h-4" /> : `0${s.id}`}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{s.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">{s.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <ErrorBanner message={bannerError} onDismiss={() => setBannerError('')} />

      {/* STEP CONTENT */}
      <div className="glass-card rounded-2xl p-6 sm:p-8 space-y-6">
        {/* STEP 1: EVENT DETAILS */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Step 1: Event Details
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Define the event identity, timing window, venue, and guest capacity.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Event Name *
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Horizon Tech Fest 2026, Aarav & Priya Wedding, AI Bootcamp"
                className={`glass-input ${errors.title ? 'border-rose-500/70' : ''}`}
              />
              {errors.title && <p className="text-xs text-rose-400 mt-1">{errors.title}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2.5">
                Event Type *
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {EVENT_TYPES.map((t) => {
                  const selected = form.type === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleTypeSelect(t.id)}
                      className={`p-3 rounded-xl border text-left transition ${
                        selected
                          ? 'bg-violet-600/25 border-cyan-400/60 shadow-md'
                          : 'bg-navy-950/70 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-display font-bold text-sm text-white">
                          {t.label}
                        </span>
                        <span className={`h-1.5 w-5 rounded-full bg-gradient-to-r ${t.accent}`} />
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-2">{t.tagline}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {form.type === 'other' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Specify Event Type *
                </label>
                <input
                  type="text"
                  value={form.customTypeName}
                  onChange={(e) => setForm({ ...form, customTypeName: e.target.value })}
                  placeholder="e.g., Product Launch, Charity Gala, Alumni Meetup"
                  className={`glass-input ${errors.customTypeName ? 'border-rose-500/70' : ''}`}
                />
                {errors.customTypeName && (
                  <p className="text-xs text-rose-400 mt-1">{errors.customTypeName}</p>
                )}
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5">
                  <Calendar className="w-3.5 h-3.5 text-cyan-400" /> Event Date *
                </label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className={`glass-input ${errors.date ? 'border-rose-500/70' : ''}`}
                />
                {errors.date && <p className="text-xs text-rose-400 mt-1">{errors.date}</p>}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-violet-400" /> Start Time *
                </label>
                <input
                  type="time"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  className={`glass-input font-mono ${errors.startTime ? 'border-rose-500/70' : ''}`}
                />
                {errors.startTime && (
                  <p className="text-xs text-rose-400 mt-1">{errors.startTime}</p>
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5">
                  <Clock className="w-3.5 h-3.5 text-cyan-400" /> End Time *
                </label>
                <input
                  type="time"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  className={`glass-input font-mono ${errors.endTime ? 'border-rose-500/70' : ''}`}
                />
                {errors.endTime && <p className="text-xs text-rose-400 mt-1">{errors.endTime}</p>}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5">
                  <MapPin className="w-3.5 h-3.5 text-violet-400" /> Venue *
                </label>
                <input
                  type="text"
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  placeholder="e.g., Taj Palace Ballroom, Delhi or IIT Main Auditorium"
                  className={`glass-input ${errors.venue ? 'border-rose-500/70' : ''}`}
                />
                {errors.venue && <p className="text-xs text-rose-400 mt-1">{errors.venue}</p>}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-1.5">
                  <Users className="w-3.5 h-3.5 text-emerald-400" /> Number of Guests *
                </label>
                <input
                  type="number"
                  min="5"
                  value={form.guests}
                  onChange={(e) => setForm({ ...form, guests: e.target.value })}
                  className={`glass-input font-mono ${errors.guests ? 'border-rose-500/70' : ''}`}
                />
                {errors.guests && <p className="text-xs text-rose-400 mt-1">{errors.guests}</p>}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: BUDGET IN INR */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  Step 2: Budget Preferences (₹ INR)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Set your total budget cap in Indian Rupees and customize category preferences.
                </p>
              </div>
              <button
                type="button"
                onClick={autoDistributeBudget}
                className="btn-secondary !py-2 !px-3.5 text-xs self-start"
              >
                <Wallet className="w-3.5 h-3.5 text-cyan-300" />
                Auto-Distribute ₹ Cap
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-navy-950/80 border border-violet-400/30">
              <label className="block text-xs font-semibold text-violet-300 uppercase tracking-wider mb-2">
                Total Event Budget in Indian Rupees (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-display text-xl font-bold text-cyan-300">
                  ₹
                </span>
                <input
                  type="number"
                  min="500"
                  step="500"
                  value={form.budget}
                  onChange={(e) => setForm({ ...form, budget: e.target.value })}
                  className={`glass-input !pl-10 font-display text-xl font-bold text-white ${
                    errors.budget ? 'border-rose-500/70' : ''
                  }`}
                />
              </div>
              {errors.budget && <p className="text-xs text-rose-400 mt-1">{errors.budget}</p>}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { key: 'venue', label: 'Venue Budget Preference (₹)' },
                { key: 'food', label: 'Food Budget Preference (₹)' },
                { key: 'decoration', label: 'Decoration Budget Preference (₹)' },
                { key: 'entertainment', label: 'Entertainment Budget Preference (₹)' },
                { key: 'emergencyReserve', label: 'Emergency Reserve Preference (₹)' },
              ].map((field) => {
                const val = Number(prefs[field.key]) || 0;
                const share = totalBudgetNum > 0 ? Math.round((val / totalBudgetNum) * 100) : 0;
                return (
                  <div key={field.key} className="p-4 rounded-xl bg-navy-950/60 border border-white/10">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label className="font-medium text-slate-300">{field.label}</label>
                      <span className="font-mono text-cyan-300">{share}%</span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">
                        ₹
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={prefs[field.key]}
                        onChange={(e) => updateBudgetPref(field.key, e.target.value)}
                        className={`glass-input !pl-7 font-mono ${
                          errors[field.key] ? 'border-rose-500/70' : ''
                        }`}
                      />
                    </div>
                    {errors[field.key] && (
                      <p className="text-xs text-rose-400 mt-1">{errors[field.key]}</p>
                    )}
                  </div>
                );
              })}

              {/* Allocation Live Meter */}
              <div
                className={`p-4 rounded-xl border flex flex-col justify-center ${
                  allocationDiff < 0
                    ? 'bg-rose-500/10 border-rose-500/40'
                    : 'bg-emerald-500/10 border-emerald-500/35'
                }`}
              >
                <div className="text-xs text-slate-300 mb-1">Preferences Sum vs. Cap</div>
                <div className="font-display text-lg font-bold text-white">
                  {formatCurrency(allocatedSum, 'INR')} / {formatCurrency(totalBudgetNum, 'INR')}
                </div>
                <div
                  className={`text-xs mt-1 ${
                    allocationDiff < 0 ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {allocationDiff < 0
                    ? `Over cap by ${formatCurrency(Math.abs(allocationDiff), 'INR')} — Devil's Advocate will catch & rebalance this.`
                    : `${formatCurrency(allocationDiff, 'INR')} unallocated buffer remaining.`}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: EVENT REQUIREMENTS */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Step 3: Event Requirements
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Every field below directly shapes your generated schedule, budget items, and crew
                tasks.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Event Theme *
                </label>
                <input
                  type="text"
                  value={form.requirements.theme}
                  onChange={(e) => updateRequirement('theme', e.target.value)}
                  placeholder="e.g., Cyber-Neon Tech, Royal Marigold, Minimalist Executive"
                  className={`glass-input ${errors.theme ? 'border-rose-500/70' : ''}`}
                />
                {errors.theme && <p className="text-xs text-rose-400 mt-1">{errors.theme}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Food Requirements *
                </label>
                <input
                  type="text"
                  value={form.requirements.food}
                  onChange={(e) => updateRequirement('food', e.target.value)}
                  placeholder="e.g., Pure Veg North Indian Buffet, Live Chaat + Mocktails"
                  className={`glass-input ${errors.food ? 'border-rose-500/70' : ''}`}
                />
                {errors.food && <p className="text-xs text-rose-400 mt-1">{errors.food}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Decoration Requirements
                </label>
                <input
                  type="text"
                  value={form.requirements.decoration}
                  onChange={(e) => updateRequirement('decoration', e.target.value)}
                  placeholder="e.g., LED stage backdrop, floral entrance arch, fairy lights"
                  className="glass-input"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Entertainment Requirements
                </label>
                <input
                  type="text"
                  value={form.requirements.entertainment}
                  onChange={(e) => updateRequirement('entertainment', e.target.value)}
                  placeholder="e.g., Live acoustic band, DJ night, keynote fireside chat"
                  className="glass-input"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Special Activities
                </label>
                <input
                  type="text"
                  value={form.requirements.activities}
                  onChange={(e) => updateRequirement('activities', e.target.value)}
                  placeholder="e.g., 6-hour Hackathon sprint, Photo Booth, Sangeet games, Quiz"
                  className="glass-input"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Additional Instructions
                </label>
                <textarea
                  rows={3}
                  value={form.requirements.instructions}
                  onChange={(e) => updateRequirement('instructions', e.target.value)}
                  placeholder="e.g., Wheelchair access needed, strict 10 PM sound curfew, VIP green room..."
                  className="glass-input resize-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: REVIEW & ASSEMBLE */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Step 4: Review &amp; Generate Event Plan
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Verify your inputs below. All three agents will plan, build, and audit strictly
                from these specifications.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              {/* Review Step 1 */}
              <div className="p-4 rounded-2xl bg-navy-950/75 border border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <span className="font-display font-bold text-sm text-white">Event Details</span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-cyan-300 hover:underline inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                </div>
                <div>
                  <span className="text-slate-400">Name:</span>{' '}
                  <strong className="text-white">{form.title}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Type:</span>{' '}
                  <strong className="text-violet-300">{displayType}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Date &amp; Time:</span>{' '}
                  <strong className="text-white">
                    {form.date} ({form.startTime}–{form.endTime})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Venue:</span>{' '}
                  <strong className="text-white">{form.venue}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Guests:</span>{' '}
                  <strong className="text-cyan-300">{form.guests}</strong>
                </div>
              </div>

              {/* Review Step 2 */}
              <div className="p-4 rounded-2xl bg-navy-950/75 border border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <span className="font-display font-bold text-sm text-white">Budget (₹)</span>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-cyan-300 hover:underline inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                </div>
                <div>
                  <span className="text-slate-400">Total Cap:</span>{' '}
                  <strong className="text-emerald-300 font-mono">
                    {formatCurrency(totalBudgetNum, 'INR')}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400">Venue:</span>{' '}
                  <span className="font-mono text-white">{formatCurrency(prefs.venue, 'INR')}</span>
                </div>
                <div>
                  <span className="text-slate-400">Food:</span>{' '}
                  <span className="font-mono text-white">{formatCurrency(prefs.food, 'INR')}</span>
                </div>
                <div>
                  <span className="text-slate-400">Decoration:</span>{' '}
                  <span className="font-mono text-white">
                    {formatCurrency(prefs.decoration, 'INR')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Entertainment:</span>{' '}
                  <span className="font-mono text-white">
                    {formatCurrency(prefs.entertainment, 'INR')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Emergency Reserve:</span>{' '}
                  <span className="font-mono text-cyan-300">
                    {formatCurrency(prefs.emergencyReserve, 'INR')}
                  </span>
                </div>
              </div>

              {/* Review Step 3 */}
              <div className="p-4 rounded-2xl bg-navy-950/75 border border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <span className="font-display font-bold text-sm text-white">Requirements</span>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="text-cyan-300 hover:underline inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" /> Edit
                  </button>
                </div>
                <div>
                  <span className="text-slate-400">Theme:</span>{' '}
                  <span className="text-white">{form.requirements.theme || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400">Food:</span>{' '}
                  <span className="text-white">{form.requirements.food || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-400">Decoration:</span>{' '}
                  <span className="text-white">{form.requirements.decoration || 'Standard'}</span>
                </div>
                <div>
                  <span className="text-slate-400">Entertainment:</span>{' '}
                  <span className="text-white">
                    {form.requirements.entertainment || 'Standard'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400">Activities:</span>{' '}
                  <span className="text-white">{form.requirements.activities || 'Standard'}</span>
                </div>
                {form.requirements.instructions && (
                  <div>
                    <span className="text-slate-400">Instructions:</span>{' '}
                    <span className="text-amber-200">{form.requirements.instructions}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-r from-violet-600/15 via-indigo-600/10 to-cyan-500/15 border border-violet-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-xs text-slate-300">
                <strong className="text-white block mb-0.5">
                  Orchestration Mode:{' '}
                  {settings.aiMode === 'gemini'
                    ? 'Gemini Live Backend + Fallback'
                    : 'Built-in 3-Agent Engine'}
                </strong>
                Mastermind, Workhorse &amp; Devil&apos;s Advocate will validate, build, audit, and
                save your plan to LocalStorage.
              </div>
              <button
                type="button"
                onClick={handleAssembleTeam}
                className="btn-primary !px-7 !py-3.5 text-sm sm:text-base shrink-0 shadow-[0_0_28px_rgba(139,92,246,0.45)]"
              >
                <Sparkles className="w-4 h-4" />
                Assemble My AI Team
              </button>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="pt-5 border-t border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 1}
            className="btn-secondary"
          >
            <ArrowLeft className="w-4 h-4" />
            Previous
          </button>

          {step < 4 ? (
            <button type="button" onClick={handleNext} className="btn-primary">
              Continue to Step {step + 1}
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <span className="text-xs text-slate-400">
              Ready — click &ldquo;Assemble My AI Team&rdquo; above
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
