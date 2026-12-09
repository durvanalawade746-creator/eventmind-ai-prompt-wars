import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  Download,
  RotateCcw,
  Settings as SettingsIcon,
  Trash2,
  Upload,
  Wifi,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { CURRENCIES } from '../utils/formatters';

export function SettingsPage() {
  const {
    settings,
    setSettings,
    events,
    resetDemoData,
    clearAllData,
    importEventsJson,
    showToast,
  } = useEvents();

  const [healthStatus, setHealthStatus] = useState(null);
  const [testingHealth, setTestingHealth] = useState(false);
  const fileInputRef = useRef(null);

  const testBackend = async () => {
    setTestingHealth(true);
    setHealthStatus(null);
    try {
      const url = `${(settings.backendUrl || 'http://localhost:8787').replace(/\/$/, '')}/api/health`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setHealthStatus({
        ok: true,
        message: data.geminiConfigured
          ? `Connected! Gemini API active (${data.model}).`
          : 'Backend reachable, but GEMINI_API_KEY is not set in .env (fallback engine will be used).',
      });
    } catch (err) {
      setHealthStatus({
        ok: false,
        message: `Backend unreachable (${err.message}). Run "npm run server" or use Built-in 3-Agent Engine.`,
      });
    } finally {
      setTestingHealth(false);
    }
  };

  const handleExportAll = () => {
    const blob = new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eventmind-ai-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('All events exported.');
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        importEventsJson(parsed);
      } catch (err) {
        showToast(err.message || 'Invalid JSON file', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="glass-card rounded-2xl p-6">
        <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
          <SettingsIcon className="w-6 h-6 text-violet-400" />
          Platform Settings
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Configure organizer profile, currency, Gemini backend connection, and LocalStorage data.
        </p>
      </div>

      {/* Organizer & Currency */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <h3 className="font-display font-bold text-white text-base">
          Workspace & Display Preferences
        </h3>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Organizer Name</label>
            <input
              type="text"
              value={settings.organizerName}
              onChange={(e) => setSettings({ ...settings, organizerName: e.target.value })}
              className="glass-input"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Organization / Team</label>
            <input
              type="text"
              value={settings.organization}
              onChange={(e) => setSettings({ ...settings, organization: e.target.value })}
              className="glass-input"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Currency</label>
            <select
              value={settings.currency}
              onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
              className="glass-input"
            >
              {Object.values(CURRENCIES).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* AI Engine Config */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-cyan-400" />
          <h3 className="font-display font-bold text-white text-base">
            AI Collaboration Engine & Secure Gemini Backend
          </h3>
        </div>
        <p className="text-xs text-slate-400">
          API keys stay strictly on the Node backend (`server/index.js`) and are never exposed in
          the browser. If the backend is offline, EVENTMIND AI seamlessly uses its built-in
          deterministic 3-Agent Engine.
        </p>

        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setSettings({ ...settings, aiMode: 'simulation' })}
            className={`p-4 rounded-xl border text-left transition ${
              settings.aiMode === 'simulation'
                ? 'bg-violet-600/20 border-cyan-400/60'
                : 'bg-navy-950/70 border-white/10 hover:border-white/25'
            }`}
          >
            <div className="font-semibold text-sm text-white">Built-in 3-Agent Engine</div>
            <div className="text-xs text-slate-400 mt-1">
              Instant, offline-ready multi-agent orchestration & audit loop.
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSettings({ ...settings, aiMode: 'gemini' })}
            className={`p-4 rounded-xl border text-left transition ${
              settings.aiMode === 'gemini'
                ? 'bg-violet-600/20 border-cyan-400/60'
                : 'bg-navy-950/70 border-white/10 hover:border-white/25'
            }`}
          >
            <div className="font-semibold text-sm text-white">Secure Gemini API Backend</div>
            <div className="text-xs text-slate-400 mt-1">
              Routes orchestration requests to `server/index.js` using `GEMINI_API_KEY`.
            </div>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label className="block text-xs text-slate-400 mb-1.5">Backend Proxy URL</label>
            <input
              type="text"
              value={settings.backendUrl}
              onChange={(e) => setSettings({ ...settings, backendUrl: e.target.value })}
              className="glass-input font-mono text-xs"
            />
          </div>
          <button
            type="button"
            onClick={testBackend}
            disabled={testingHealth}
            className="btn-secondary shrink-0"
          >
            <Wifi className="w-4 h-4 text-cyan-400" />
            {testingHealth ? 'Checking...' : 'Test Backend Connection'}
          </button>
        </div>

        {healthStatus && (
          <div
            className={`p-3 rounded-xl text-xs border flex items-center gap-2 ${
              healthStatus.ok
                ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                : 'bg-amber-500/10 border-amber-400/30 text-amber-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{healthStatus.message}</span>
          </div>
        )}
      </div>

      {/* LocalStorage Management */}
      <div className="glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-emerald-400" />
          <h3 className="font-display font-bold text-white text-base">
            LocalStorage Persistence ({events.length} Saved Event{events.length === 1 ? '' : 's'})
          </h3>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={handleExportAll} className="btn-secondary text-xs sm:text-sm">
            <Download className="w-4 h-4 text-cyan-300" />
            Backup All Events (.JSON)
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="btn-secondary text-xs sm:text-sm"
          >
            <Upload className="w-4 h-4 text-violet-300" />
            Import Backup (.JSON)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />

          <button onClick={resetDemoData} className="btn-secondary text-xs sm:text-sm">
            <RotateCcw className="w-4 h-4 text-emerald-300" />
            Restore Demo Events
          </button>

          <button
            onClick={clearAllData}
            className="btn-secondary text-xs sm:text-sm border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
          >
            <Trash2 className="w-4 h-4" />
            Clear All Events (Test Empty State)
          </button>
        </div>
      </div>
    </div>
  );
}
