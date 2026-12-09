import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Clock,
  Edit3,
  LayoutList,
  Link2,
  Plus,
  RefreshCw,
  Table2,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { EmptyState } from '../components/ui/StateViews';
import {
  detectScheduleConflicts,
  minutesToTime,
  timeToMinutes,
  uid,
} from '../utils/formatters';

const CATEGORIES = ['All', 'Logistics', 'Program', 'Catering', 'Tech', 'Buffer'];

function formatDuration(startTime, endTime) {
  let diff = timeToMinutes(endTime) - timeToMinutes(startTime);
  if (diff <= 0) return 'Invalid window';
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function SchedulePage() {
  const {
    activeEvent,
    updateEvent,
    setActivePage,
    resetDemoData,
    runAutoRevise,
    showToast,
  } = useEvents();

  const [viewMode, setViewMode] = useState('timeline'); // 'timeline' | 'table'
  const [filterCat, setFilterCat] = useState('All');
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newSlot, setNewSlot] = useState({
    startTime: '12:00',
    endTime: '13:00',
    title: '',
    owner: 'Ops Lead',
    location: activeEvent?.venue || 'Main Hall',
    category: 'Program',
    dependencies: '',
    notes: '',
  });

  const schedule = useMemo(() => {
    const raw = activeEvent?.schedule || [];
    return [...raw].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }, [activeEvent?.schedule]);

  // Detect overlaps + calculate concrete suggested alternative timings
  const conflictDetails = useMemo(() => {
    const rawConflicts = detectScheduleConflicts(schedule);
    return rawConflicts.map((c) => {
      const first = schedule.find((s) => s.id === c.firstId);
      const second = schedule.find((s) => s.id === c.secondId);
      const prevEnd = timeToMinutes(first?.endTime || '10:00');
      const secStart = timeToMinutes(second?.startTime || '10:00');
      const secEnd = timeToMinutes(second?.endTime || '11:00');
      const duration = Math.max(15, secEnd - secStart);
      return {
        ...c,
        secondTitle: second?.title || 'Conflicting Activity',
        suggestedStart: minutesToTime(prevEnd),
        suggestedEnd: minutesToTime(prevEnd + duration),
      };
    });
  }, [schedule]);

  const conflictIds = new Set(conflictDetails.flatMap((c) => [c.firstId, c.secondId]));

  if (!activeEvent) {
    return (
      <EmptyState
        title="No Event Schedule Loaded"
        description="Create an event or restore demo events to build and edit your smart timeline."
        onCreate={() => setActivePage('create')}
        onRestoreDemo={resetDemoData}
      />
    );
  }

  const visibleSlots =
    filterCat === 'All' ? schedule : schedule.filter((s) => s.category === filterCat);

  const handleAddSlot = (e) => {
    e.preventDefault();
    if (!newSlot.title.trim()) return;
    if (timeToMinutes(newSlot.endTime) <= timeToMinutes(newSlot.startTime)) {
      showToast('End time must be after start time.', 'error');
      return;
    }
    const item = { ...newSlot, id: uid('sch') };
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      schedule: [...(ev.schedule || []), item],
    }));
    setNewSlot({
      startTime: '12:00',
      endTime: '13:00',
      title: '',
      owner: 'Ops Lead',
      location: activeEvent.venue || 'Main Hall',
      category: 'Program',
      dependencies: '',
      notes: '',
    });
    setShowAdd(false);
    showToast('Activity added to schedule.');
  };

  const applySuggestedTiming = (conflict) => {
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      schedule: (ev.schedule || []).map((s) =>
        s.id === conflict.secondId
          ? {
              ...s,
              startTime: conflict.suggestedStart,
              endTime: conflict.suggestedEnd,
            }
          : s
      ),
    }));
    showToast(
      `Shifted "${conflict.secondTitle}" to ${conflict.suggestedStart}–${conflict.suggestedEnd}.`
    );
  };

  const startEdit = (slot) => {
    setEditingId(slot.id);
    setEditDraft({
      ...slot,
      dependencies: Array.isArray(slot.dependencies)
        ? slot.dependencies.join(', ')
        : slot.dependencies || '',
    });
  };

  const saveEdit = () => {
    if (!editDraft?.title.trim()) return;
    if (timeToMinutes(editDraft.endTime) <= timeToMinutes(editDraft.startTime)) {
      showToast('End time must be after start time.', 'error');
      return;
    }
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      schedule: (ev.schedule || []).map((s) => (s.id === editingId ? editDraft : s)),
    }));
    setEditingId(null);
    setEditDraft(null);
    showToast('Activity updated.');
  };

  const updateInlineField = (id, field, value) => {
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      schedule: (ev.schedule || []).map((s) => (s.id === id ? { ...s, [field]: value } : s)),
    }));
  };

  const deleteSlot = (id) => {
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      schedule: (ev.schedule || []).filter((s) => s.id !== id),
    }));
    showToast('Activity removed from schedule.', 'info');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <CalendarClock className="w-6 h-6 text-cyan-400" />
            Smart Event Schedule
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {activeEvent.title} · {schedule.length} activities · Automatic duration, dependency &amp;
            overlap detection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Timeline / Table View Switcher */}
          <div className="inline-flex rounded-xl bg-navy-950/90 border border-white/10 p-1">
            <button
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                viewMode === 'timeline'
                  ? 'bg-violet-600/30 text-white border border-violet-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              Timeline
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                viewMode === 'table'
                  ? 'bg-cyan-500/25 text-white border border-cyan-400/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Table
            </button>
          </div>

          {conflictDetails.length > 0 && (
            <button
              onClick={() => runAutoRevise(activeEvent.id)}
              className="btn-secondary border-amber-400/40 text-amber-200 text-xs sm:text-sm"
            >
              <RefreshCw className="w-4 h-4 text-amber-400" />
              Auto-Resolve All
            </button>
          )}
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="btn-primary text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            Add Activity
          </button>
        </div>
      </div>

      {/* Overlapping Time Slots + Suggested Alternative Timings */}
      {conflictDetails.length > 0 && (
        <div className="rounded-2xl border border-rose-500/45 bg-rose-500/10 p-5 space-y-3">
          <div className="flex items-center gap-2 text-rose-300 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" />
            Detected {conflictDetails.length} Conflicting Time Slot(s)
          </div>
          <div className="space-y-2.5">
            {conflictDetails.map((c, i) => (
              <div
                key={i}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-navy-950/70 border border-rose-500/25 text-xs"
              >
                <div className="space-y-1">
                  <p className="text-rose-200 font-medium">{c.message}</p>
                  <p className="text-emerald-300">
                    Suggested Alternative Timing for &ldquo;{c.secondTitle}&rdquo;:{' '}
                    <strong className="font-mono">
                      {c.suggestedStart} – {c.suggestedEnd}
                    </strong>
                  </p>
                </div>
                <button
                  onClick={() => applySuggestedTiming(c)}
                  className="btn-secondary !py-1.5 !px-3 text-xs border-emerald-400/40 text-emerald-200 shrink-0"
                >
                  <Wand2 className="w-3.5 h-3.5 text-emerald-400" />
                  Apply Suggested Time
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Activity Form */}
      {showAdd && (
        <form
          onSubmit={handleAddSlot}
          className="glass-card rounded-2xl p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 border-cyan-400/30"
        >
          <div>
            <label className="block text-xs text-slate-400 mb-1">Start Time *</label>
            <input
              type="time"
              value={newSlot.startTime}
              onChange={(e) => setNewSlot({ ...newSlot, startTime: e.target.value })}
              className="glass-input font-mono"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">End Time *</label>
            <input
              type="time"
              value={newSlot.endTime}
              onChange={(e) => setNewSlot({ ...newSlot, endTime: e.target.value })}
              className="glass-input font-mono"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Activity Name *</label>
            <input
              type="text"
              value={newSlot.title}
              onChange={(e) => setNewSlot({ ...newSlot, title: e.target.value })}
              placeholder="e.g., VIP Reception & Soundcheck"
              className="glass-input"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Category</label>
            <select
              value={newSlot.category}
              onChange={(e) => setNewSlot({ ...newSlot, category: e.target.value })}
              className="glass-input"
            >
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Assigned Person / Team</label>
            <input
              type="text"
              value={newSlot.owner}
              onChange={(e) => setNewSlot({ ...newSlot, owner: e.target.value })}
              className="glass-input"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Task Dependencies</label>
            <input
              type="text"
              value={newSlot.dependencies}
              onChange={(e) => setNewSlot({ ...newSlot, dependencies: e.target.value })}
              placeholder="e.g., Gate Setup, AV Check"
              className="glass-input"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Location / Zone</label>
            <input
              type="text"
              value={newSlot.location}
              onChange={(e) => setNewSlot({ ...newSlot, location: e.target.value })}
              className="glass-input"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-between gap-2">
            <span className="text-xs text-cyan-300 font-mono">
              Duration: {formatDuration(newSlot.startTime, newSlot.endTime)}
            </span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save Activity
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilterCat(cat)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition ${
              filterCat === cat
                ? 'bg-violet-600/25 border-violet-400/50 text-white'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* VIEW 1: TIMELINE VIEW */}
      {viewMode === 'timeline' && (
        <div className="relative pl-6 sm:pl-8 space-y-4 before:content-[''] before:absolute before:left-2.5 sm:before:left-3.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-violet-500 before:via-cyan-400 before:to-emerald-400">
          {visibleSlots.length === 0 ? (
            <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
              No activities in this category.
            </div>
          ) : (
            visibleSlots.map((slot) => {
              const isEditing = editingId === slot.id;
              const hasConflict = conflictIds.has(slot.id);
              const duration = formatDuration(slot.startTime, slot.endTime);

              if (isEditing && editDraft) {
                return (
                  <div
                    key={slot.id}
                    className="relative glass-card rounded-2xl p-5 border-cyan-400/50 grid sm:grid-cols-2 lg:grid-cols-4 gap-3"
                  >
                    <input
                      type="time"
                      value={editDraft.startTime}
                      onChange={(e) => setEditDraft({ ...editDraft, startTime: e.target.value })}
                      className="glass-input font-mono"
                    />
                    <input
                      type="time"
                      value={editDraft.endTime}
                      onChange={(e) => setEditDraft({ ...editDraft, endTime: e.target.value })}
                      className="glass-input font-mono"
                    />
                    <input
                      type="text"
                      value={editDraft.title}
                      onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                      className="glass-input sm:col-span-2"
                      placeholder="Activity title"
                    />
                    <select
                      value={editDraft.category}
                      onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                      className="glass-input"
                    >
                      {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={editDraft.owner}
                      onChange={(e) => setEditDraft({ ...editDraft, owner: e.target.value })}
                      placeholder="Assigned person/team"
                      className="glass-input"
                    />
                    <input
                      type="text"
                      value={editDraft.dependencies}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, dependencies: e.target.value })
                      }
                      placeholder="Dependencies"
                      className="glass-input"
                    />
                    <input
                      type="text"
                      value={editDraft.location}
                      onChange={(e) => setEditDraft({ ...editDraft, location: e.target.value })}
                      placeholder="Location"
                      className="glass-input"
                    />
                    <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
                      <button onClick={() => setEditingId(null)} className="btn-secondary !py-1.5">
                        <X className="w-4 h-4" /> Cancel
                      </button>
                      <button onClick={saveEdit} className="btn-primary !py-1.5">
                        <Check className="w-4 h-4" /> Save
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div key={slot.id} className="relative">
                  <span
                    className={`absolute -left-[22px] sm:-left-[26px] top-6 w-3.5 h-3.5 rounded-full border-2 border-[#040714] ${
                      hasConflict ? 'bg-rose-400 animate-ping' : 'bg-cyan-400'
                    }`}
                  />
                  <div
                    className={`glass-card-hover rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      hasConflict ? 'border-rose-500/55 bg-rose-950/20' : ''
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs px-2.5 py-1 rounded-lg bg-navy-950 border border-white/10 text-cyan-300">
                          {slot.startTime} – {slot.endTime}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-slate-300">
                          <Clock className="w-3 h-3 text-violet-300" />
                          {duration}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-400/25">
                          {slot.category}
                        </span>
                        {hasConflict && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-semibold">
                            Overlap Conflict
                          </span>
                        )}
                      </div>

                      <h3 className="font-display font-bold text-white text-base">{slot.title}</h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span>
                          Assigned: <strong className="text-slate-200">{slot.owner}</strong>
                        </span>
                        <span>
                          Location: <strong className="text-slate-200">{slot.location}</strong>
                        </span>
                        {slot.dependencies && (
                          <span className="inline-flex items-center gap-1 text-cyan-300">
                            <Link2 className="w-3 h-3" />
                            Deps: {Array.isArray(slot.dependencies) ? slot.dependencies.join(', ') : slot.dependencies}
                          </span>
                        )}
                      </div>
                      {slot.notes && <p className="text-xs text-slate-300">{slot.notes}</p>}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                      <button
                        onClick={() => startEdit(slot)}
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white transition"
                        title="Edit activity"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteSlot(slot.id)}
                        className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 transition"
                        title="Delete activity"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VIEW 2: TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-navy-950/90 text-slate-400 uppercase text-[11px] tracking-wider border-b border-white/10">
                <tr>
                  <th className="py-3.5 px-4">Activity</th>
                  <th className="py-3.5 px-4">Start</th>
                  <th className="py-3.5 px-4">End</th>
                  <th className="py-3.5 px-4">Duration</th>
                  <th className="py-3.5 px-4">Assigned Team</th>
                  <th className="py-3.5 px-4">Dependencies</th>
                  <th className="py-3.5 px-4 text-right">Delete</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {visibleSlots.map((slot) => {
                  const hasConflict = conflictIds.has(slot.id);
                  return (
                    <tr
                      key={slot.id}
                      className={`hover:bg-white/[0.02] ${hasConflict ? 'bg-rose-950/20' : ''}`}
                    >
                      <td className="py-3 px-4 min-w-[210px]">
                        <input
                          type="text"
                          value={slot.title}
                          onChange={(e) => updateInlineField(slot.id, 'title', e.target.value)}
                          className="glass-input !py-1.5 !px-2.5 text-xs"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="time"
                          value={slot.startTime}
                          onChange={(e) => updateInlineField(slot.id, 'startTime', e.target.value)}
                          className="glass-input !py-1.5 !px-2 text-xs font-mono"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="time"
                          value={slot.endTime}
                          onChange={(e) => updateInlineField(slot.id, 'endTime', e.target.value)}
                          className="glass-input !py-1.5 !px-2 text-xs font-mono"
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-cyan-300 whitespace-nowrap">
                        {formatDuration(slot.startTime, slot.endTime)}
                      </td>
                      <td className="py-3 px-4 min-w-[140px]">
                        <input
                          type="text"
                          value={slot.owner}
                          onChange={(e) => updateInlineField(slot.id, 'owner', e.target.value)}
                          className="glass-input !py-1.5 !px-2.5 text-xs"
                        />
                      </td>
                      <td className="py-3 px-4 min-w-[160px]">
                        <input
                          type="text"
                          value={
                            Array.isArray(slot.dependencies)
                              ? slot.dependencies.join(', ')
                              : slot.dependencies || ''
                          }
                          placeholder="None"
                          onChange={(e) =>
                            updateInlineField(slot.id, 'dependencies', e.target.value)
                          }
                          className="glass-input !py-1.5 !px-2.5 text-xs"
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => deleteSlot(slot.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                          title="Delete activity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
