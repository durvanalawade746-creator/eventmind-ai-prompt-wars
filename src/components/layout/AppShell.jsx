import React, { useState } from 'react';
import {
  Bot,
  CalendarClock,
  CheckSquare,
  FileBarChart2,
  Home,
  LayoutDashboard,
  Menu,
  PlusCircle,
  RotateCcw,
  Settings,
  ShieldAlert,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useEvents } from '../../context/EventContext';
import { formatDate } from '../../utils/formatters';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'create', label: 'Create New Event', icon: PlusCircle },
  { id: 'collaboration', label: 'AI Agent Room', icon: Bot },
  { id: 'schedule', label: 'Smart Schedule', icon: CalendarClock },
  { id: 'budget', label: 'Budget Planner', icon: Wallet },
  { id: 'checklist', label: 'Smart Checklist', icon: CheckSquare },
  { id: 'risks', label: 'Risk Center', icon: ShieldAlert },
  { id: 'reports', label: 'Event Reports', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }) {
  const {
    events,
    activeEvent,
    activeEventId,
    setActiveEventId,
    activePage,
    setActivePage,
    resetDemoData,
    settings,
  } = useEvents();
  const [mobileOpen, setMobileOpen] = useState(false);

  const openRisksCount = (activeEvent?.risks || []).filter((r) => r.status === 'Open').length;

  const handleNav = (pageId) => {
    setActivePage(pageId);
    setMobileOpen(false);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="p-5 border-b border-white/10">
        <button
          onClick={() => handleNav('landing')}
          className="flex items-center gap-3 text-left group w-full"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-violet-600/30 group-hover:scale-105 transition">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="font-display font-bold text-base tracking-tight text-white">
              EVENTMIND <span className="text-cyan-400">AI</span>
            </div>
            <div className="text-[11px] text-slate-400">The Power of Three</div>
          </div>
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <button
          onClick={() => handleNav('landing')}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition mb-2"
        >
          <Home className="w-4 h-4" />
          <span>Landing Showcase</span>
        </button>

        <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
          Workspace
        </div>

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? 'bg-gradient-to-r from-violet-600/30 to-cyan-500/20 text-white border border-violet-400/30 shadow-inner'
                  : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-300' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'risks' && openRisksCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                  {openRisksCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Engine Status Footer */}
      <div className="p-4 border-t border-white/10">
        <div className="rounded-xl bg-navy-950/80 border border-white/10 p-3 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-slate-400">Orchestrator</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {settings.aiMode === 'gemini' ? 'Gemini Proxy' : '3-Agent Core'}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 truncate">
            {settings.organizerName} · {settings.currency}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#040714] text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-white/10 bg-[#070B19]/90 backdrop-blur-xl sticky top-0 h-screen no-print">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#070B19] border-r border-white/10 h-full z-10">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070B19]/80 backdrop-blur-xl px-4 sm:px-6 py-3.5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:text-white"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-base sm:text-lg font-bold text-white truncate">
                    {NAV_ITEMS.find((i) => i.id === activePage)?.label || 'EVENTMIND AI'}
                  </h1>
                  {activeEvent?.isDemo && (
                    <span className="px-2 py-0.5 text-[10px] font-mono font-semibold uppercase rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30 shrink-0">
                      Demo Data
                    </span>
                  )}
                </div>
                {activeEvent && (
                  <p className="text-xs text-slate-400 truncate">
                    Active: <span className="text-cyan-300">{activeEvent.title}</span> ·{' '}
                    {formatDate(activeEvent.date)}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {events.length > 0 && (
                <select
                  value={activeEventId || ''}
                  onChange={(e) => setActiveEventId(e.target.value)}
                  className="rounded-xl bg-navy-950/90 border border-white/10 px-2.5 py-2 text-xs sm:text-sm text-slate-200 max-w-[150px] sm:max-w-[220px] focus:outline-none focus:border-cyan-400/50"
                  aria-label="Switch active event"
                >
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              )}
              <button
                onClick={resetDemoData}
                className="btn-secondary !px-3 !py-2 text-xs"
                title="Reset to sample demo events"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden md:inline">Reset Demo</span>
              </button>
              <button
                onClick={() => setActivePage('create')}
                className="btn-primary !px-3.5 !py-2 text-xs sm:text-sm"
              >
                <PlusCircle className="w-4 h-4" />
                <span className="hidden sm:inline">New Event</span>
              </button>
            </div>
          </div>
        </header>

        <main key={activePage} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-page-in">
          {children}
        </main>
      </div>
    </div>
  );
}
