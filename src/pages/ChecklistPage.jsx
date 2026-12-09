import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Circle,
  Plus,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { useEvents } from '../context/EventContext';
import { EmptyState } from '../components/ui/StateViews';
import { daysUntil, formatDate, uid } from '../utils/formatters';

export const CHECKLIST_STAGES = [
  'Before the Event',
  'One Week Before',
  'One Day Before',
  'Event Day',
  'After the Event',
];

function normalizeStage(task) {
  if (CHECKLIST_STAGES.includes(task.phase)) return task.phase;
  if (task.phase === 'Post-Event' || (task.dueOffsetDays ?? 0) < 0) return 'After the Event';
  if ((task.dueOffsetDays ?? 0) === 0) return 'Event Day';
  if ((task.dueOffsetDays ?? 0) === 1) return 'One Day Before';
  if ((task.dueOffsetDays ?? 0) <= 7) return 'One Week Before';
  return 'Before the Event';
}

function computeDeadlineDate(eventDateStr, dueOffsetDays = 0, explicitDeadline = '') {
  if (explicitDeadline) return explicitDeadline;
  if (!eventDateStr) return '';
  const base = new Date(`${eventDateStr}T00:00:00`);
  if (Number.isNaN(base.getTime())) return '';
  base.setDate(base.getDate() - (Number(dueOffsetDays) || 0));
  return base.toISOString().slice(0, 10);
}

export function ChecklistPage() {
  const { activeEvent, updateEvent, setActivePage, resetDemoData, showToast } = useEvents();
  const [stageFilter, setStageFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [justCompletedId, setJustCompletedId] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    phase: 'One Week Before',
    priority: 'Medium',
    status: 'Pending',
    deadline: '',
    owner: 'Coordinator',
  });

  const tasks = activeEvent?.checklist || [];
  const daysLeft = activeEvent ? daysUntil(activeEvent.date) : 30;

  const normalizedTasks = useMemo(
    () =>
      tasks.map((t) => ({
        ...t,
        stage: normalizeStage(t),
        status: t.completed ? 'Completed' : t.status || 'Pending',
        resolvedDeadline: computeDeadlineDate(
          activeEvent?.date,
          t.dueOffsetDays,
          t.deadline
        ),
      })),
    [tasks, activeEvent?.date]
  );

  // Pending task warnings
  const pendingHighTasks = normalizedTasks.filter(
    (t) => !t.completed && t.priority === 'High'
  );
  const urgentImminentTasks = normalizedTasks.filter(
    (t) =>
      !t.completed &&
      daysLeft <= 7 &&
      (t.stage === 'Before the Event' || t.stage === 'One Week Before' || t.stage === 'One Day Before')
  );

  if (!activeEvent) {
    return (
      <EmptyState
        title="No Smart Checklist Loaded"
        description="Create an event or load demo data to manage your 5-stage preparation checklist."
        onCreate={() => setActivePage('create')}
        onRestoreDemo={resetDemoData}
      />
    );
  }

  const completedCount = normalizedTasks.filter((t) => t.completed).length;
  const pct = normalizedTasks.length
    ? Math.round((completedCount / normalizedTasks.length) * 100)
    : 0;

  const filtered = normalizedTasks.filter((t) => {
    const matchesStage = stageFilter === 'All' || t.stage === stageFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      (t.owner || '').toLowerCase().includes(q);
    return matchesStage && matchesSearch;
  });

  const toggleTask = (id) => {
    const target = tasks.find((t) => t.id === id);
    const willComplete = !target?.completed;
    if (willComplete) {
      setJustCompletedId(id);
      setTimeout(() => setJustCompletedId((curr) => (curr === id ? null : curr)), 700);
    }

    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      checklist: (ev.checklist || []).map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              status: !t.completed ? 'Completed' : 'Pending',
            }
          : t
      ),
    }));
  };

  const updateTaskField = (id, field, value) => {
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      checklist: (ev.checklist || []).map((t) => {
        if (t.id !== id) return t;
        if (field === 'status') {
          return {
            ...t,
            status: value,
            completed: value === 'Completed',
          };
        }
        return { ...t, [field]: value };
      }),
    }));
  };

  const deleteTask = (id) => {
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      checklist: (ev.checklist || []).filter((t) => t.id !== id),
    }));
    showToast('Task removed from checklist.', 'info');
  };

  const addTask = (e) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;
    const isDone = newTask.status === 'Completed';
    updateEvent(activeEvent.id, (ev) => ({
      ...ev,
      checklist: [
        ...(ev.checklist || []),
        {
          id: uid('chk'),
          title: newTask.title.trim(),
          phase: newTask.phase,
          priority: newTask.priority,
          status: newTask.status,
          deadline: newTask.deadline,
          owner: newTask.owner.trim() || 'Coordinator',
          dueOffsetDays:
            newTask.phase === 'After the Event'
              ? -2
              : newTask.phase === 'Event Day'
                ? 0
                : newTask.phase === 'One Day Before'
                  ? 1
                  : newTask.phase === 'One Week Before'
                    ? 5
                    : 14,
          completed: isDone,
        },
      ],
    }));
    setNewTask({
      title: '',
      phase: 'One Week Before',
      priority: 'Medium',
      status: 'Pending',
      deadline: '',
      owner: 'Coordinator',
    });
    setShowAdd(false);
    showToast('Custom task added.');
  };

  return (
    <div className="space-y-6">
      {/* Header & Overall Progress */}
      <div className="glass-card rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex-1">
          <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2.5">
            <CheckSquare className="w-6 h-6 text-emerald-400" />
            Smart Preparation Checklist
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            {activeEvent.title} · Event Date: {formatDate(activeEvent.date)} (
            {daysLeft >= 0 ? `T-${daysLeft} days` : 'Completed'})
          </p>

          <div className="mt-4 max-w-lg">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-300 font-medium">
                {completedCount} of {normalizedTasks.length} tasks completed
              </span>
              <span className="font-mono font-bold text-cyan-300">{pct}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-navy-950 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>

        <button
          onClick={() => setShowAdd((v) => !v)}
          className="btn-primary self-start lg:self-center"
        >
          <Plus className="w-4 h-4" />
          Add Custom Task
        </button>
      </div>

      {/* Pending Task Warnings */}
      {(pendingHighTasks.length > 0 || urgentImminentTasks.length > 0) && (
        <div className="rounded-2xl border border-amber-500/45 bg-amber-500/10 p-4 space-y-1.5 text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-semibold text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Pending Task Warning
          </div>
          {pendingHighTasks.length > 0 && (
            <p className="text-amber-100 pl-6">
              <strong>{pendingHighTasks.length} High-Priority task(s)</strong> are still pending (
              next up: &ldquo;{pendingHighTasks[0].title}&rdquo;).
            </p>
          )}
          {urgentImminentTasks.length > 0 && (
            <p className="text-rose-200 pl-6">
              Event is in <strong>{Math.max(0, daysLeft)} day(s)</strong>, and{' '}
              <strong>{urgentImminentTasks.length}</strong> pre-event task(s) remain incomplete!
            </p>
          )}
        </div>
      )}

      {/* Add Custom Task Form */}
      {showAdd && (
        <form
          onSubmit={addTask}
          className="glass-card rounded-2xl p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-3 border-cyan-400/35"
        >
          <input
            type="text"
            placeholder="Task name *"
            value={newTask.title}
            onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
            className="glass-input sm:col-span-2"
            required
          />
          <select
            value={newTask.phase}
            onChange={(e) => setNewTask({ ...newTask, phase: e.target.value })}
            className="glass-input"
          >
            {CHECKLIST_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            value={newTask.priority}
            onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}
            className="glass-input"
          >
            <option value="High">High Priority</option>
            <option value="Medium">Medium Priority</option>
            <option value="Low">Low Priority</option>
          </select>
          <input
            type="date"
            value={newTask.deadline}
            onChange={(e) => setNewTask({ ...newTask, deadline: e.target.value })}
            className="glass-input"
            title="Deadline"
          />
          <input
            type="text"
            placeholder="Responsible person"
            value={newTask.owner}
            onChange={(e) => setNewTask({ ...newTask, owner: e.target.value })}
            className="glass-input"
          />
          <div className="sm:col-span-2 lg:col-span-6 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Task
            </button>
          </div>
        </form>
      )}

      {/* Stage Tabs + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['All', ...CHECKLIST_STAGES].map((stage) => {
            const count =
              stage === 'All'
                ? normalizedTasks.length
                : normalizedTasks.filter((t) => t.stage === stage).length;
            return (
              <button
                key={stage}
                onClick={() => setStageFilter(stage)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                  stageFilter === stage
                    ? 'bg-violet-600/25 border-violet-400/50 text-white'
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {stage} <span className="font-mono text-[10px] opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search task or person..."
            className="glass-input !pl-9 !py-2 text-xs"
          />
        </div>
      </div>

      {/* Checklist Rows */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
            No tasks in this stage yet. Click &ldquo;Add Custom Task&rdquo; to create one.
          </div>
        ) : (
          filtered.map((task) => {
            const celebrating = justCompletedId === task.id;
            return (
              <div
                key={task.id}
                className={`glass-card rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 transition-all duration-300 ${
                  celebrating
                    ? 'scale-[1.01] border-emerald-400/70 bg-emerald-500/15 shadow-[0_0_24px_rgba(16,185,129,0.25)]'
                    : task.completed
                      ? 'opacity-70 border-emerald-500/20'
                      : 'hover:border-violet-400/35'
                }`}
              >
                {/* Checkbox + Editable Task Name */}
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <button
                    onClick={() => toggleTask(task.id)}
                    className={`mt-0.5 transition-transform duration-300 shrink-0 ${
                      celebrating ? 'scale-125' : 'hover:scale-110'
                    }`}
                    aria-label="Toggle task completion"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-500 hover:text-cyan-300" />
                    )}
                  </button>

                  <input
                    type="text"
                    value={task.title}
                    onChange={(e) => updateTaskField(task.id, 'title', e.target.value)}
                    className={`bg-transparent border-b border-transparent focus:border-cyan-400/50 focus:outline-none text-sm font-medium w-full transition ${
                      task.completed ? 'line-through text-slate-400' : 'text-white'
                    }`}
                  />
                </div>

                {/* Metadata Controls: Stage, Priority, Deadline, Status, Responsible Person, Delete */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-8 xl:pl-0">
                  <select
                    value={task.stage}
                    onChange={(e) => updateTaskField(task.id, 'phase', e.target.value)}
                    className="glass-input !w-auto !py-1 !px-2 text-xs"
                    title="Lifecycle Stage"
                  >
                    {CHECKLIST_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <select
                    value={task.priority}
                    onChange={(e) => updateTaskField(task.id, 'priority', e.target.value)}
                    className={`glass-input !w-auto !py-1 !px-2 text-xs font-semibold ${
                      task.priority === 'High'
                        ? 'text-rose-300'
                        : task.priority === 'Medium'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                    title="Priority"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>

                  <div className="inline-flex items-center gap-1 rounded-lg bg-navy-950/80 border border-white/10 px-2 py-1">
                    <Calendar className="w-3 h-3 text-cyan-400 shrink-0" />
                    <input
                      type="date"
                      value={task.resolvedDeadline}
                      onChange={(e) => updateTaskField(task.id, 'deadline', e.target.value)}
                      className="bg-transparent text-xs font-mono text-slate-200 focus:outline-none"
                      title="Deadline"
                    />
                  </div>

                  <select
                    value={task.status}
                    onChange={(e) => updateTaskField(task.id, 'status', e.target.value)}
                    className={`glass-input !w-auto !py-1 !px-2 text-xs ${
                      task.status === 'Completed'
                        ? 'text-emerald-300'
                        : task.status === 'In Progress'
                          ? 'text-cyan-300'
                          : 'text-amber-200'
                    }`}
                    title="Status"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>

                  <div className="inline-flex items-center gap-1 rounded-lg bg-navy-950/80 border border-white/10 px-2 py-1">
                    <User className="w-3 h-3 text-violet-300 shrink-0" />
                    <input
                      type="text"
                      value={task.owner}
                      onChange={(e) => updateTaskField(task.id, 'owner', e.target.value)}
                      className="bg-transparent text-xs text-slate-200 w-24 focus:outline-none"
                      title="Responsible person"
                    />
                  </div>

                  <button
                    onClick={() => deleteTask(task.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    title="Delete task"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
