import React from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FolderPlus,
  Info,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';

export function AgentThinkingLoader({ stepText = 'Orchestrating Mastermind, Workhorse & Devil’s Advocate...' }) {
  return (
    <div className="glass-card rounded-2xl p-8 text-center relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-violet-600/10 via-cyan-500/10 to-violet-600/10 animate-pulse" />
      <div className="relative z-10 max-w-xl mx-auto">
        <div className="flex items-center justify-center gap-4 mb-6">
          <div className="h-12 w-12 rounded-2xl bg-violet-500/20 border border-violet-400/40 flex items-center justify-center text-violet-300 animate-bounce">
            <Bot className="w-6 h-6" />
          </div>
          <div className="h-0.5 w-8 bg-gradient-to-r from-violet-400 to-cyan-400" />
          <div className="h-12 w-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300 animate-bounce [animation-delay:150ms]">
            <Wrench className="w-6 h-6" />
          </div>
          <div className="h-0.5 w-8 bg-gradient-to-r from-cyan-400 to-rose-400" />
          <div className="h-12 w-12 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 animate-bounce [animation-delay:300ms]">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>
        <h3 className="font-display text-xl font-bold text-white mb-2">
          Power of Three in Motion
        </h3>
        <p className="text-sm text-slate-300 mb-5">{stepText}</p>
        <div className="w-full h-2 rounded-full bg-navy-950 overflow-hidden border border-white/10">
          <div className="h-full w-2/3 bg-gradient-to-r from-violet-500 via-cyan-400 to-violet-500 rounded-full animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title = 'No Events Found',
  description = 'Create your first AI-orchestrated event plan or restore the demo dataset to explore all modules.',
  onCreate,
  onRestoreDemo,
}) {
  return (
    <div className="glass-card rounded-2xl p-10 text-center max-w-2xl mx-auto my-8">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 border border-violet-400/30 flex items-center justify-center mx-auto mb-5 text-cyan-300">
        <Sparkles className="w-8 h-8" />
      </div>
      <h3 className="font-display text-2xl font-bold text-white mb-2">{title}</h3>
      <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">{description}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {onCreate && (
          <button onClick={onCreate} className="btn-primary">
            <FolderPlus className="w-4 h-4" />
            Create New Event
          </button>
        )}
        {onRestoreDemo && (
          <button onClick={onRestoreDemo} className="btn-secondary">
            <RotateCcw className="w-4 h-4" />
            Restore Demo Events
          </button>
        )}
      </div>
    </div>
  );
}

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="text-rose-300 hover:text-white p-1">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function ToastBanner({ toast }) {
  if (!toast) return null;
  const styles = {
    success: 'border-emerald-400/40 bg-emerald-950/90 text-emerald-100',
    warning: 'border-amber-400/40 bg-amber-950/90 text-amber-100',
    error: 'border-rose-400/40 bg-rose-950/90 text-rose-100',
    info: 'border-cyan-400/40 bg-slate-900/95 text-cyan-100',
  };
  const Icon =
    toast.type === 'warning' || toast.type === 'error'
      ? AlertTriangle
      : toast.type === 'info'
        ? Info
        : CheckCircle2;

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-fade-in no-print">
      <div
        className={`flex items-center gap-3 px-4 py-3 rounded-xl border backdrop-blur-xl shadow-2xl text-sm font-medium ${styles[toast.type] || styles.success}`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
