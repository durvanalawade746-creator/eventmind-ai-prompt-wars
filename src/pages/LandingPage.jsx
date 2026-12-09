import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Cpu,
  GitBranch,
  Layers,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { EVENT_TYPES, formatCurrency, formatDate } from '../utils/formatters';

const AGENT_PROFILES = [
  {
    id: 'mastermind',
    name: 'Mastermind',
    title: 'Chief Event Strategist',
    tag: 'Architecture & Guardrails',
    accent: 'from-violet-500 to-indigo-500',
    border: 'border-violet-500/35',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-400/30',
    icon: Bot,
    description:
      'Decomposes event goals, guest scale, and budget ceilings into strategic execution pillars and weighted cost targets.',
    capabilities: [
      'Guest-to-budget ratio modeling',
      'Milestone & phase orchestration',
      'Dynamic category weight allocation',
    ],
  },
  {
    id: 'workhorse',
    name: 'Workhorse',
    title: 'Deliverables & Ops Engine',
    tag: 'Execution & Logistics',
    accent: 'from-cyan-500 to-blue-500',
    border: 'border-cyan-500/35',
    badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    icon: Wrench,
    description:
      'Turns strategy into ready-to-edit deliverables: minute-by-minute run-of-show timelines, vendor ledgers, and crew checklists.',
    capabilities: [
      'Time-blocked run-of-show builder',
      'Itemized vendor cost breakdowns',
      'Owner-assigned task rosters',
    ],
  },
  {
    id: 'advocate',
    name: "Devil's Advocate",
    title: 'Adversarial Risk Auditor',
    tag: 'Verification & Safety',
    accent: 'from-rose-500 to-amber-500',
    border: 'border-rose-500/35',
    badgeClass: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    icon: ShieldAlert,
    description:
      'Stress-tests every draft for budget overruns, missing contingency reserves, schedule collisions, and day-of failure modes.',
    capabilities: [
      'Real-time budget overrun detection',
      'Schedule overlap & buffer auditing',
      'Automated revision enforcement',
    ],
  },
];

const COLLAB_EXCHANGE = [
  {
    step: 1,
    agent: 'Mastermind',
    badge: 'Strategy Blueprint',
    color: 'text-violet-300',
    pill: 'bg-violet-500/15 border-violet-400/30 text-violet-300',
    message:
      'Targeting 650 guests within a strict $18,000 cap. Prioritizing Production & AV (28%) and Catering (24%) while holding a 3-pillar execution plan.',
    meta: 'Handing target weights to Workhorse →',
  },
  {
    step: 2,
    agent: 'Workhorse',
    badge: 'Initial Draft v1.0',
    color: 'text-cyan-300',
    pill: 'bg-cyan-500/15 border-cyan-400/30 text-cyan-300',
    message:
      'Generated 6 run-of-show blocks (08:00–20:30), 6 vendor line items totaling $19,260, and 7 pre-event/day-of operational tasks.',
    meta: 'Submitting draft v1.0 to Devil’s Advocate →',
  },
  {
    step: 3,
    agent: "Devil's Advocate",
    badge: 'Audit Rejection',
    color: 'text-rose-300',
    pill: 'bg-rose-500/15 border-rose-400/30 text-rose-300',
    message:
      'BLOCKED: Draft v1.0 overruns budget by $1,260 (107%), carries $0 contingency reserve, and leaves 0 min AV changeover before the main stage headliner.',
    meta: 'Triggering mandatory revision loop ↻',
  },
  {
    step: 4,
    agent: 'Mastermind & Workhorse',
    badge: 'Revised & Certified v2.0',
    color: 'text-emerald-300',
    pill: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
    message:
      'Rebalanced vendor caps to $16,560 + $1,440 (8% Contingency Shield) = $18,000 exact cap. Added 15-min tech sync buffers and backup generator task. Readiness: 94/100.',
    meta: 'Approved by all 3 agents ✓',
  },
];

export function LandingPage({ onSelectEventType }) {
  const { setActivePage, events, settings, resetDemoData } = useEvents();
  const [collabStep, setCollabStep] = useState(2);
  const [autoPlaying, setAutoPlaying] = useState(false);

  // Pull real active/first event from app data for floating preview cards when available
  const sampleEvent = events[0] || null;
  const sampleBudgetEst = sampleEvent
    ? (sampleEvent.budgetItems || []).reduce((s, i) => s + (Number(i.estimated) || 0), 0)
    : 18000;
  const sampleSchedule = sampleEvent?.schedule?.slice(0, 3) || [
    { id: '1', startTime: '09:30', title: 'Opening Keynote & Soundcheck', category: 'Program' },
    { id: '2', startTime: '10:30', title: 'Main Sprint & Sponsor Expo', category: 'Tech' },
    { id: '3', startTime: '17:30', title: 'Headliner Finale & Awards', category: 'Program' },
  ];

  // Live workspace statistics computed strictly from actual LocalStorage app data
  const hasRealData = events.length > 0;
  const stats = hasRealData
    ? (() => {
        const totalBudgetManaged = events.reduce((s, e) => s + (Number(e.budget) || 0), 0);
        const allTasks = events.flatMap((e) => e.checklist || []);
        const completedTasks = allTasks.filter((t) => t.completed).length;
        const allRisks = events.flatMap((e) => e.risks || []);
        const mitigatedRisks = allRisks.filter((r) => r.status === 'Mitigated').length;
        const totalScheduleBlocks = events.reduce(
          (s, e) => s + (e.schedule ? e.schedule.length : 0),
          0
        );
        const totalRevisions = events.reduce(
          (s, e) => s + (e.revisions ? e.revisions.length : 0),
          0
        );
        const avgReadiness = Math.round(
          events.reduce((s, e) => s + (Number(e.approvalVerdict?.readinessScore) || 90), 0) /
            events.length
        );

        return {
          totalEvents: events.length,
          totalBudgetManaged,
          totalTasks: allTasks.length,
          completedTasks,
          totalRisks: allRisks.length,
          mitigatedRisks,
          totalScheduleBlocks,
          totalRevisions,
          avgReadiness,
        };
      })()
    : null;

  useEffect(() => {
    if (!autoPlaying) return undefined;
    const timer = setInterval(() => {
      setCollabStep((prev) => {
        if (prev >= COLLAB_EXCHANGE.length - 1) {
          setAutoPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1200);
    return () => clearInterval(timer);
  }, [autoPlaying]);

  const handlePlayPreview = () => {
    setCollabStep(0);
    setAutoPlaying(true);
  };

  return (
    <div className="min-h-screen bg-[#040714] text-slate-100 overflow-x-hidden">
      {/* Top Startup Navigation */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#040714]/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-3 text-left group"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-400 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.45)] group-hover:scale-105 transition">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-display font-bold text-lg tracking-tight text-white">
                EVENTMIND <span className="text-cyan-400">AI</span>
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#how-it-works" className="hover:text-white transition">
              How It Works
            </a>
            <a href="#ai-team" className="hover:text-white transition">
              AI Team
            </a>
            <a href="#features" className="hover:text-white transition">
              Features
            </a>
            <a href="#live-preview" className="hover:text-white transition">
              Collaboration
            </a>
            <a href="#stats" className="hover:text-white transition">
              Live Metrics
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setActivePage('dashboard')}
              className="btn-secondary !py-2 !px-3.5 text-xs sm:text-sm"
            >
              Dashboard
            </button>
            <button
              onClick={() => setActivePage('create')}
              className="btn-primary !py-2 !px-4 text-xs sm:text-sm shadow-[0_0_24px_rgba(139,92,246,0.35)]"
            >
              Start Planning
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative pt-14 pb-24 sm:pt-20 sm:pb-32 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Futuristic AI Network Background */}
        <div className="absolute inset-0 bg-ai-grid pointer-events-none" />
        <div className="absolute top-0 left-1/4 w-[520px] h-[520px] rounded-full bg-violet-600/20 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-[460px] h-[460px] rounded-full bg-cyan-500/15 blur-[120px] pointer-events-none" />

        <div className="relative z-10 max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Hero Left Copy */}
          <div className="lg:col-span-6 space-y-7">
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/[0.05] border border-violet-400/30 backdrop-blur-md text-xs font-medium text-slate-200 shadow-[0_0_20px_rgba(139,92,246,0.18)]">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
              <span>EVENTMIND AI · Multi-Agent Autonomous Event OS</span>
            </div>

            <div className="space-y-4">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-tight leading-[1.05] text-white">
                Three AI Minds.{' '}
                <span className="bg-gradient-to-r from-violet-400 via-cyan-300 to-indigo-400 bg-clip-text text-transparent">
                  One Perfect Event.
                </span>
              </h1>
              <p className="text-lg sm:text-xl font-medium text-slate-300 max-w-xl">
                Plan smarter. Spend wiser. Execute flawlessly.
              </p>
              <p className="text-sm sm:text-base text-slate-400 max-w-xl leading-relaxed">
                Three specialized AI agents—<span className="text-violet-300 font-medium">Mastermind</span>,{' '}
                <span className="text-cyan-300 font-medium">Workhorse</span>, and{' '}
                <span className="text-rose-300 font-medium">Devil&apos;s Advocate</span>—collaborate in
                real time to architect, generate, stress-test, and certify your complete event plan.
              </p>
            </div>

            {/* Required Two Hero CTA Buttons */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                onClick={() => setActivePage('create')}
                className="btn-primary !px-7 !py-3.5 text-base shadow-[0_0_32px_rgba(139,92,246,0.45)]"
              >
                <Sparkles className="w-4 h-4" />
                Start Planning
              </button>
              <a
                href="#ai-team"
                className="btn-secondary !px-7 !py-3.5 text-base border-white/15 hover:border-cyan-400/50"
              >
                <Bot className="w-4 h-4 text-cyan-300" />
                Explore AI Agents
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Adversarial Budget Audits
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-400" /> Conflict-Free Schedules
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-violet-400" /> 100% Editable & Saved
              </span>
            </div>
          </div>

          {/* Hero Right: Animated 3-Agent Collaboration Illustration + Floating Cards */}
          <div className="lg:col-span-6 relative">
            <div className="relative mx-auto max-w-[540px] min-h-[450px] sm:min-h-[490px] flex items-center justify-center">
              {/* Outer Glowing AI Halo */}
              <div className="absolute w-72 h-72 sm:w-80 sm:h-80 rounded-full border border-violet-500/20 animate-pulse" />
              <div className="absolute w-52 h-52 sm:w-60 sm:h-60 rounded-full border border-cyan-400/20" />

              {/* Animated SVG Neural Mesh Connecting the 3 Agents */}
              <svg
                viewBox="0 0 400 360"
                className="w-full h-auto max-w-[440px] drop-shadow-[0_0_24px_rgba(6,182,212,0.2)]"
              >
                <defs>
                  <linearGradient id="gradVioletCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#8B5CF6" />
                    <stop offset="100%" stopColor="#06B6D4" />
                  </linearGradient>
                  <linearGradient id="gradCyanRose" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#06B6D4" />
                    <stop offset="100%" stopColor="#F43F5E" />
                  </linearGradient>
                  <linearGradient id="gradRoseViolet" x1="100%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#F43F5E" />
                    <stop offset="100%" stopColor="#8B5CF6" />
                  </linearGradient>
                </defs>

                {/* Triangle Neural Links */}
                <line
                  x1="200"
                  y1="56"
                  x2="78"
                  y2="274"
                  stroke="url(#gradVioletCyan)"
                  strokeWidth="2.5"
                  className="animate-dash-flow"
                />
                <line
                  x1="78"
                  y1="274"
                  x2="322"
                  y2="274"
                  stroke="url(#gradCyanRose)"
                  strokeWidth="2.5"
                  className="animate-dash-flow"
                />
                <line
                  x1="322"
                  y1="274"
                  x2="200"
                  y2="56"
                  stroke="url(#gradRoseViolet)"
                  strokeWidth="2.5"
                  className="animate-dash-flow"
                />

                {/* Spokes to EventMind Core */}
                <line x1="200" y1="56" x2="200" y2="190" stroke="rgba(139,92,246,0.45)" strokeWidth="1.5" />
                <line x1="78" y1="274" x2="200" y2="190" stroke="rgba(6,182,212,0.45)" strokeWidth="1.5" />
                <line x1="322" y1="274" x2="200" y2="190" stroke="rgba(244,63,94,0.45)" strokeWidth="1.5" />

                {/* Central Event Core */}
                <circle cx="200" cy="190" r="42" fill="#0B1224" stroke="url(#gradVioletCyan)" strokeWidth="2.5" />
                <circle cx="200" cy="190" r="52" fill="none" stroke="rgba(34,211,238,0.22)" strokeWidth="1" strokeDasharray="4 4" />
                <text x="200" y="186" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="Space Grotesk, sans-serif">
                  EVENTMIND
                </text>
                <text x="200" y="202" textAnchor="middle" fill="#22D3EE" fontSize="9" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                  CORE SYNC
                </text>

                {/* Node 1: Mastermind (Top) */}
                <g>
                  <circle cx="200" cy="56" r="30" fill="#13102B" stroke="#8B5CF6" strokeWidth="2.5" />
                  <text x="200" y="53" textAnchor="middle" fill="#DDD6FE" fontSize="9.5" fontWeight="700">
                    MASTERMIND
                  </text>
                  <text x="200" y="66" textAnchor="middle" fill="#A78BFA" fontSize="8">
                    Strategy
                  </text>
                </g>

                {/* Node 2: Workhorse (Bottom Left) */}
                <g>
                  <circle cx="78" cy="274" r="30" fill="#091D2C" stroke="#06B6D4" strokeWidth="2.5" />
                  <text x="78" y="271" textAnchor="middle" fill="#CFFAFE" fontSize="9.5" fontWeight="700">
                    WORKHORSE
                  </text>
                  <text x="78" y="284" textAnchor="middle" fill="#22D3EE" fontSize="8">
                    Deliverables
                  </text>
                </g>

                {/* Node 3: Devil's Advocate (Bottom Right) */}
                <g>
                  <circle cx="322" cy="274" r="30" fill="#28101C" stroke="#F43F5E" strokeWidth="2.5" />
                  <text x="322" y="271" textAnchor="middle" fill="#FFE4E6" fontSize="9" fontWeight="700">
                    ADVOCATE
                  </text>
                  <text x="322" y="284" textAnchor="middle" fill="#FDA4AF" fontSize="8">
                    Audit Loop
                  </text>
                </g>
              </svg>

              {/* Floating Card 1: Intelligent Budget Preview */}
              <button
                type="button"
                onClick={() => setActivePage('budget')}
                className="animate-float-slow absolute -top-2 -left-2 sm:left-0 w-56 sm:w-64 glass-card rounded-2xl p-3.5 text-left border-violet-400/35 shadow-[0_12px_36px_rgba(139,92,246,0.25)] hover:border-cyan-400/60 transition"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-violet-300">
                    <Wallet className="w-3.5 h-3.5" /> Budget Guardrail
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                    Balanced
                  </span>
                </div>
                <div className="font-display font-bold text-base text-white">
                  {formatCurrency(sampleBudgetEst, settings.currency)}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {sampleEvent ? sampleEvent.title : '8% Contingency Shield Active'}
                </div>
              </button>

              {/* Floating Card 2: Smart Schedule Preview */}
              <button
                type="button"
                onClick={() => setActivePage('schedule')}
                className="animate-float-delayed absolute -bottom-3 -right-2 sm:right-0 w-60 sm:w-72 glass-card rounded-2xl p-3.5 text-left border-cyan-400/35 shadow-[0_12px_36px_rgba(6,182,212,0.22)] hover:border-violet-400/60 transition"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                    <CalendarClock className="w-3.5 h-3.5" /> Smart Schedule
                  </span>
                  <span className="text-[10px] font-mono text-emerald-300">0 Conflicts</span>
                </div>
                <div className="space-y-1.5">
                  {sampleSchedule.slice(0, 2).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-2 text-[11px] bg-navy-950/80 rounded-lg px-2.5 py-1.5 border border-white/5"
                    >
                      <span className="font-mono text-cyan-300 shrink-0">{s.startTime}</span>
                      <span className="text-slate-200 truncate">{s.title}</span>
                    </div>
                  ))}
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 1. HOW IT WORKS */}
      <section
        id="how-it-works"
        className="py-20 px-4 sm:px-6 lg:px-8 border-t border-white/10 bg-[#060B18]/80"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
              How It Works
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2 mb-3">
              A Self-Correcting Three-Agent Workflow
            </h2>
            <p className="text-slate-400 text-sm sm:text-base">
              Unlike single-shot AI generators, EVENTMIND AI forces every draft through an
              adversarial audit-and-revision loop before presenting your final plan.
            </p>
          </div>

          <div className="grid md:grid-cols-4 gap-5">
            {[
              {
                step: '01',
                title: 'Mastermind Strategizes',
                desc: 'Analyzes event format, guest headcount, date lead time, and budget cap to build weighted category targets.',
                icon: Bot,
                accent: 'text-violet-300 border-violet-500/30',
              },
              {
                step: '02',
                title: 'Workhorse Executes',
                desc: 'Generates the time-blocked run-of-show, itemized vendor ledger, and phase-grouped crew checklist.',
                icon: Wrench,
                accent: 'text-cyan-300 border-cyan-500/30',
              },
              {
                step: '03',
                title: "Devil's Advocate Audits",
                desc: 'Hunts for budget overruns, zero-buffer transitions, missing contingency, and event-specific risks.',
                icon: ShieldAlert,
                accent: 'text-rose-300 border-rose-500/30',
              },
              {
                step: '04',
                title: 'Revise & Certify',
                desc: 'Agents patch every detected flaw, carve out an 8% safety shield, and issue an editable approved plan.',
                icon: ShieldCheck,
                accent: 'text-emerald-300 border-emerald-500/30',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className={`glass-card-hover rounded-2xl p-6 relative border ${item.accent.split(' ')[1]}`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${item.accent.split(' ')[0]}`} />
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-500">
                      STEP {item.step}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-white mb-2">{item.title}</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. MEET YOUR AI TEAM */}
      <section id="ai-team" className="py-20 px-4 sm:px-6 lg:px-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-violet-400">
                Meet Your AI Team
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2">
                Three Specialized Minds. Zero Blind Spots.
              </h2>
            </div>
            <button
              onClick={() => setActivePage('collaboration')}
              className="btn-secondary self-start md:self-auto text-xs sm:text-sm"
            >
              Open Agent War Room <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {AGENT_PROFILES.map((agent) => {
              const Icon = agent.icon;
              return (
                <div
                  key={agent.id}
                  className={`glass-card-hover rounded-3xl p-6 sm:p-7 border ${agent.border} flex flex-col`}
                >
                  <div className="flex items-start justify-between gap-3 mb-5">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${agent.accent} flex items-center justify-center text-white shadow-lg`}
                      >
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-display text-xl font-bold text-white">{agent.name}</h3>
                        <p className="text-xs text-slate-400">{agent.title}</p>
                      </div>
                    </div>
                  </div>

                  <span
                    className={`inline-block self-start text-[11px] font-semibold px-3 py-1 rounded-full border mb-4 ${agent.badgeClass}`}
                  >
                    {agent.tag}
                  </span>

                  <p className="text-sm text-slate-300 leading-relaxed mb-5 flex-1">
                    {agent.description}
                  </p>

                  <ul className="space-y-2 pt-4 border-t border-white/10">
                    {agent.capabilities.map((cap) => (
                      <li key={cap} className="flex items-center gap-2 text-xs text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. SMART FEATURES */}
      <section
        id="features"
        className="py-20 px-4 sm:px-6 lg:px-8 border-t border-white/10 bg-[#060B18]/80"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
              Smart Features
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2 mb-3">
              Every Deliverable Editable. Every Risk Tracked.
            </h2>
            <p className="text-slate-400 text-sm sm:text-base">
              Click any module below to explore live interactive controls backed by LocalStorage.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            {[
              {
                page: 'budget',
                icon: Wallet,
                title: 'Intelligent Budget Optimization',
                desc: 'Interactive category donut & bar charts, inline vendor actuals, overrun alerts, and one-click auto-rebalancing with an 8% Contingency Shield.',
                badge: 'Budget Planner',
                color: 'text-violet-300',
              },
              {
                page: 'schedule',
                icon: CalendarClock,
                title: 'Conflict-Free Smart Scheduling',
                desc: 'Minute-by-minute run-of-show editor with real-time timestamp overlap detection, category filters, and automatic transition buffer resolution.',
                badge: 'Smart Schedule',
                color: 'text-cyan-300',
              },
              {
                page: 'risks',
                icon: ShieldAlert,
                title: 'Adversarial Risk Detection Center',
                desc: 'Live readiness scoring and severity-tagged operational, safety, and budget playbooks generated and re-audited by Devil’s Advocate.',
                badge: 'Risk Center',
                color: 'text-rose-300',
              },
              {
                page: 'checklist',
                icon: CheckSquare,
                title: 'Phase-Grouped Smart Checklist',
                desc: 'Actionable Pre-Event, Event Day, and Post-Event task manager with priority badges, owner assignments, search, and live completion tracking.',
                badge: 'Smart Checklist',
                color: 'text-emerald-300',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <button
                  key={feat.page}
                  onClick={() => setActivePage(feat.page)}
                  className="glass-card-hover rounded-2xl p-6 sm:p-7 text-left group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                        <Icon className={`w-6 h-6 ${feat.color}`} />
                      </div>
                      <span className="text-xs font-medium text-slate-400 group-hover:text-cyan-300 inline-flex items-center gap-1 transition">
                        Open {feat.badge} <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-white mb-2">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-slate-400 leading-relaxed">{feat.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. LIVE COLLABORATION PREVIEW */}
      <section id="live-preview" className="py-20 px-4 sm:px-6 lg:px-8 border-t border-white/10">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <span className="text-xs font-semibold uppercase tracking-widest text-violet-400">
              Live Collaboration Preview
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              Watch the Agents Debate &amp; Fix Mistakes
            </h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              See how Devil&apos;s Advocate challenges Workhorse&apos;s first draft, exposes hidden
              budget and transition gaps, and forces an automated revision before final sign-off.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button onClick={handlePlayPreview} className="btn-primary text-sm">
                <Play className="w-4 h-4" />
                {autoPlaying ? 'Playing Exchange...' : 'Replay Agent Exchange'}
              </button>
              <button
                onClick={() => setActivePage('collaboration')}
                className="btn-secondary text-sm"
              >
                <GitBranch className="w-4 h-4 text-cyan-300" />
                Open Live War Room
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 glass-card rounded-3xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <span>COLLABORATION_STREAM · SAMPLE_FEST_RUN</span>
              </div>
              <div className="flex gap-1.5">
                {COLLAB_EXCHANGE.map((item, idx) => (
                  <button
                    key={item.step}
                    onClick={() => {
                      setAutoPlaying(false);
                      setCollabStep(idx);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition ${
                      collabStep === idx
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/40'
                        : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    0{item.step}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {COLLAB_EXCHANGE.map((entry, idx) => {
                const isRevealed = idx <= collabStep;
                const isFocused = idx === collabStep;
                return (
                  <div
                    key={entry.step}
                    onClick={() => {
                      setAutoPlaying(false);
                      setCollabStep(idx);
                    }}
                    className={`rounded-2xl p-4 border cursor-pointer transition-all duration-300 ${
                      isFocused
                        ? 'bg-navy-950 border-cyan-400/50 shadow-[0_0_24px_rgba(6,182,212,0.12)]'
                        : isRevealed
                          ? 'bg-navy-950/70 border-white/10 opacity-90'
                          : 'bg-navy-950/30 border-white/5 opacity-40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`font-display font-bold text-sm ${entry.color}`}>
                          {entry.agent}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${entry.pill}`}>
                          {entry.badge}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400">{entry.meta}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {entry.message}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 5. STATISTICS SECTION (Strictly computed from actual app data) */}
      <section
        id="stats"
        className="py-20 px-4 sm:px-6 lg:px-8 border-t border-white/10 bg-[#060B18]/80"
      >
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400 inline-flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" /> Live Workspace Telemetry
              </span>
              <h2 className="font-display text-3xl font-bold text-white mt-2">
                Real-Time Metrics From Your Events
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                100% live calculations derived from events currently stored in your workspace.
              </p>
            </div>
            {hasRealData && (
              <span className="text-xs font-mono text-slate-400">
                Latest Event: {formatDate(events[0]?.date)}
              </span>
            )}
          </div>

          {!hasRealData ? (
            <div className="glass-card rounded-2xl p-8 text-center">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-3" />
              <h3 className="font-display text-lg font-bold text-white mb-1">
                No Active Events in LocalStorage
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto mb-5">
                Metrics only display real workspace data. Create an event or restore the demo
                dataset to inspect live planning telemetry.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button onClick={() => setActivePage('create')} className="btn-primary text-sm">
                  <Sparkles className="w-4 h-4" /> Start Planning
                </button>
                <button onClick={resetDemoData} className="btn-secondary text-sm">
                  <RotateCcw className="w-4 h-4" /> Restore Demo Events
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="text-xs text-slate-400 mb-1">Active Events Planned</div>
                <div className="font-display text-3xl font-bold text-white">
                  {stats.totalEvents}
                </div>
                <div className="text-xs text-cyan-300 mt-1">
                  {stats.totalScheduleBlocks} schedule blocks orchestrated
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="text-xs text-slate-400 mb-1">Total Budget Managed</div>
                <div className="font-display text-3xl font-bold text-white">
                  {formatCurrency(stats.totalBudgetManaged, settings.currency)}
                </div>
                <div className="text-xs text-violet-300 mt-1">
                  {stats.totalRevisions} agent revision(s) applied
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="text-xs text-slate-400 mb-1">Checklist Tasks Tracked</div>
                <div className="font-display text-3xl font-bold text-white">
                  {stats.completedTasks} / {stats.totalTasks}
                </div>
                <div className="text-xs text-emerald-300 mt-1">
                  {stats.totalTasks > 0
                    ? `${Math.round((stats.completedTasks / stats.totalTasks) * 100)}% completed`
                    : 'No tasks yet'}
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="text-xs text-slate-400 mb-1">Risks Audited</div>
                <div className="font-display text-3xl font-bold text-white">
                  {stats.totalRisks}
                </div>
                <div className="text-xs text-amber-300 mt-1">
                  {stats.mitigatedRisks} mitigated by Devil&apos;s Advocate
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 sm:p-6">
                <div className="text-xs text-slate-400 mb-1">Average Readiness Score</div>
                <div className="font-display text-3xl font-bold text-emerald-400">
                  {stats.avgReadiness}%
                </div>
                <div className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" /> Audit-certified plans
                </div>
              </div>

              <button
                onClick={() => setActivePage('dashboard')}
                className="glass-card-hover rounded-2xl p-5 sm:p-6 text-left flex flex-col justify-between border-cyan-400/30"
              >
                <div className="text-xs text-cyan-300 font-semibold uppercase tracking-wider">
                  Workspace Ready
                </div>
                <div className="font-display text-xl font-bold text-white mt-1 flex items-center justify-between">
                  <span>Inspect Full Analytics</span>
                  <ArrowRight className="w-5 h-5 text-cyan-300" />
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Open Dashboard &amp; Executive Reports
                </div>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 6. FINAL CTA */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 border-t border-white/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-violet-600/10 via-transparent to-cyan-500/10 pointer-events-none" />
        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs text-cyan-300">
            <Zap className="w-3.5 h-3.5" /> Ready for College Fests, Workshops, Birthdays, Weddings &amp; Seminars
          </div>

          <h2 className="font-display text-3xl sm:text-5xl font-bold text-white leading-tight">
            Your Next Event Deserves{' '}
            <span className="bg-gradient-to-r from-violet-400 via-cyan-300 to-indigo-400 bg-clip-text text-transparent">
              Three Brilliant Minds.
            </span>
          </h2>

          <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
            Launch a full multi-agent planning sprint in seconds, or pick an event template below to
            start pre-configured.
          </p>

          <div className="flex flex-wrap justify-center gap-3.5 pt-2">
            <button
              onClick={() => setActivePage('create')}
              className="btn-primary !px-8 !py-3.5 text-base shadow-[0_0_32px_rgba(139,92,246,0.4)]"
            >
              <Sparkles className="w-4 h-4" />
              Start Planning
            </button>
            <button
              onClick={() => setActivePage('dashboard')}
              className="btn-secondary !px-7 !py-3.5 text-base"
            >
              <Layers className="w-4 h-4 text-cyan-300" />
              Open Dashboard
            </button>
          </div>

          {/* Event Type Quick Launch Pills */}
          <div className="flex flex-wrap justify-center gap-2 pt-6">
            {EVENT_TYPES.map((type) => (
              <button
                key={type.id}
                onClick={() => onSelectEventType(type.id)}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:border-cyan-400/50 hover:bg-white/10 transition"
              >
                + {type.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#040714] py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="font-display font-bold text-lg text-white">
              EVENTMIND <span className="text-cyan-400">AI</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              The Power of Three. The Perfect Event. · PromptWars x Syntax Squad
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs text-slate-400">
            {[
              ['dashboard', 'Dashboard'],
              ['create', 'Create Event'],
              ['collaboration', 'AI Agent Room'],
              ['schedule', 'Schedule'],
              ['budget', 'Budget'],
              ['checklist', 'Checklist'],
              ['risks', 'Risk Center'],
              ['reports', 'Reports'],
              ['settings', 'Settings'],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => setActivePage(id)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/10 hover:border-cyan-400/40 hover:text-white transition"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
