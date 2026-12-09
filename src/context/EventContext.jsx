import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createSeedEvents } from '../data/seedEvents';
import {
  auditExistingEvent,
  autoReviseEvent,
  runMultiAgentPlanning,
} from '../services/agentEngine';
import { uid } from '../utils/formatters';

const STORAGE_EVENTS_KEY = 'eventmind_events_v1';
const STORAGE_ACTIVE_KEY = 'eventmind_active_event_v1';
const STORAGE_SETTINGS_KEY = 'eventmind_settings_v1';

const DEFAULT_SETTINGS = {
  currency: 'INR',
  aiMode: 'simulation', // 'simulation' | 'gemini'
  backendUrl: 'http://localhost:8787',
  animations: true,
  organizerName: 'Alex Rivera',
  organization: 'PromptWars x Syntax Squad',
};

const EventContext = createContext(null);

function safeReadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function EventProvider({ children }) {
  const [events, setEvents] = useState(() => {
    const stored = safeReadStorage(STORAGE_EVENTS_KEY, null);
    if (Array.isArray(stored)) return stored;
    return createSeedEvents();
  });

  const [settings, setSettings] = useState(() => {
    const stored = safeReadStorage(STORAGE_SETTINGS_KEY, null);
    return stored ? { ...DEFAULT_SETTINGS, ...stored } : DEFAULT_SETTINGS;
  });

  const [activeEventId, setActiveEventId] = useState(() => {
    const storedId = safeReadStorage(STORAGE_ACTIVE_KEY, null);
    return storedId;
  });

  const [activePage, setActivePage] = useState('landing');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  // Keep activeEventId synced to a valid event when events change
  useEffect(() => {
    if (events.length === 0) {
      if (activeEventId !== null) setActiveEventId(null);
      return;
    }
    if (!activeEventId || !events.some((e) => e.id === activeEventId)) {
      setActiveEventId(events[0].id);
    }
  }, [events, activeEventId]);

  // Persist to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(events));
    } catch (e) {
      setError('Unable to persist events to LocalStorage.');
    }
  }, [events]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACTIVE_KEY, JSON.stringify(activeEventId));
    } catch {
      // ignore storage errors
    }
  }, [activeEventId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage errors
    }
  }, [settings]);

  const activeEvent = useMemo(
    () => events.find((e) => e.id === activeEventId) || events[0] || null,
    [events, activeEventId]
  );

  function showToast(message, type = 'success') {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((curr) => (curr && Date.now() - curr.id >= 3800 ? null : curr));
    }, 4000);
  }

  async function createEventWithAgents(input) {
    setError(null);
    setIsGenerating(true);
    try {
      const payload = {
        ...input,
        budget: Number(input.budget),
        guests: Number(input.guests),
        currency: input.currency || settings.currency,
      };
      const plan = await runMultiAgentPlanning(payload, settings);
      const newEvent = {
        id: uid('evt'),
        createdAt: new Date().toISOString(),
        ...payload,
        ...plan,
      };
      setEvents((prev) => [newEvent, ...prev]);
      setActiveEventId(newEvent.id);
      if (plan.fallbackReason) {
        showToast(plan.fallbackReason, 'warning');
      } else {
        showToast(`3-Agent Plan approved for "${newEvent.title}"!`);
      }
      return newEvent;
    } catch (err) {
      setError(err.message || 'Failed to generate event plan.');
      showToast(err.message || 'Generation failed', 'error');
      throw err;
    } finally {
      setIsGenerating(false);
    }
  }

  function updateEvent(eventId, updater) {
    setEvents((prev) =>
      prev.map((ev) => {
        if (ev.id !== eventId) return ev;
        return typeof updater === 'function' ? updater(ev) : { ...ev, ...updater };
      })
    );
  }

  function deleteEvent(eventId) {
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    showToast('Event deleted from LocalStorage.', 'info');
  }

  function runLiveAudit(eventId) {
    const target = events.find((e) => e.id === eventId);
    if (!target) return [];
    const liveFindings = auditExistingEvent(target, target.currency || settings.currency);

    updateEvent(eventId, (ev) => {
      // Merge new live findings without duplicating identical titles
      const existingTitles = new Set((ev.risks || []).map((r) => r.title));
      const novel = liveFindings.filter((f) => !existingTitles.has(f.title));
      const newLog = {
        id: uid('log'),
        agent: 'advocate',
        phase: 'Audit',
        title:
          liveFindings.length > 0
            ? `Live Audit Flagged ${liveFindings.length} Issue(s)`
            : 'Live Audit Passed With Zero Issues',
        summary:
          liveFindings.length > 0
            ? "Devil's Advocate scanned your edited schedule, budget & checklist and found conflicts requiring attention."
            : 'Budget cap, contingency shield, and schedule blocks all pass audit rules.',
        highlights:
          liveFindings.length > 0
            ? liveFindings.map((f) => `[${f.severity}] ${f.title}`)
            : ['All constraints verified'],
        status: liveFindings.some((f) => f.severity === 'Critical') ? 'flagged' : 'approved',
      };
      return {
        ...ev,
        risks: [...novel, ...(ev.risks || [])],
        agentLogs: [...(ev.agentLogs || []), newLog],
        approvalVerdict: {
          ...ev.approvalVerdict,
          approved: !liveFindings.some((f) => f.severity === 'Critical'),
          readinessScore: Math.max(55, 96 - liveFindings.length * 9),
        },
      };
    });

    showToast(
      liveFindings.length > 0
        ? `Devil's Advocate flagged ${liveFindings.length} issue(s)!`
        : 'Audit passed — zero issues detected!',
      liveFindings.length > 0 ? 'warning' : 'success'
    );
    return liveFindings;
  }

  function runAutoRevise(eventId) {
    const target = events.find((e) => e.id === eventId);
    if (!target) return;
    const revised = autoReviseEvent(target, target.currency || settings.currency);
    updateEvent(eventId, revised);
    showToast('Mastermind & Workhorse revised and balanced the plan!');
  }

  function resetDemoData() {
    const seeded = createSeedEvents();
    setEvents(seeded);
    setActiveEventId(seeded[0]?.id || null);
    setError(null);
    showToast('Demo events restored to LocalStorage.');
  }

  function clearAllData() {
    setEvents([]);
    setActiveEventId(null);
    showToast('All event data cleared.', 'info');
  }

  function importEventsJson(parsedArray) {
    if (!Array.isArray(parsedArray)) {
      throw new Error('Imported JSON must be an array of events.');
    }
    setEvents(parsedArray);
    setActiveEventId(parsedArray[0]?.id || null);
    showToast(`Imported ${parsedArray.length} event(s) successfully.`);
  }

  const value = {
    events,
    activeEvent,
    activeEventId,
    setActiveEventId,
    activePage,
    setActivePage,
    settings,
    setSettings,
    isGenerating,
    error,
    setError,
    toast,
    showToast,
    createEventWithAgents,
    updateEvent,
    deleteEvent,
    runLiveAudit,
    runAutoRevise,
    resetDemoData,
    clearAllData,
    importEventsJson,
  };

  return <EventContext.Provider value={value}>{children}</EventContext.Provider>;
}

export function useEvents() {
  const ctx = useContext(EventContext);
  if (!ctx) throw new Error('useEvents must be used inside EventProvider');
  return ctx;
}
