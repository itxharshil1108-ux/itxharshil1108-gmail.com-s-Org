import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckSquare,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { AssignmentItem } from '../../types';

export const AssignmentManagerView: React.FC = () => {
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'In Progress' | 'Completed'>(
    'All',
  );

  // Add Form State
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState(() =>
    new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
  );
  const [priority, setPriority] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [reminderEnabled, setReminderEnabled] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch<{ assignments: AssignmentItem[] }>('/api/assignments');
        if (active) setAssignments(res.assignments);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load assignments');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !subject.trim() || !deadline) return;
    setError(null);
    setSaving(true);

    try {
      const res = await apiFetch<{ assignment: AssignmentItem }>('/api/assignments', {
        method: 'POST',
        body: JSON.stringify({
          title,
          subject,
          description,
          deadline,
          priority,
          status: 'Pending',
          reminderEnabled,
        }),
      });
      setAssignments((prev) => [...prev, res.assignment]);
      setTitle('');
      setSubject('');
      setDescription('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create assignment');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (
    id: number,
    nextStatus: 'Pending' | 'In Progress' | 'Completed',
  ) => {
    try {
      const res = await apiFetch<{ assignment: AssignmentItem }>(`/api/assignments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setAssignments((prev) => prev.map((a) => (a.id === id ? res.assignment : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status');
    }
  };

  const handleToggleReminder = async (item: AssignmentItem) => {
    try {
      const res = await apiFetch<{ assignment: AssignmentItem }>(`/api/assignments/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ reminderEnabled: !item.reminderEnabled }),
      });
      setAssignments((prev) => prev.map((a) => (a.id === item.id ? res.assignment : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update reminder');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/assignments/${id}`, { method: 'DELETE' });
      setAssignments((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete assignment');
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const threeDays = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

  const upcomingReminders = assignments.filter(
    (a) => a.status !== 'Completed' && a.reminderEnabled && a.deadline <= threeDays,
  );

  const filtered =
    statusFilter === 'All'
      ? assignments
      : assignments.filter((a) => a.status === statusFilter);

  const pendingCount = assignments.filter((a) => a.status === 'Pending').length;
  const inProgressCount = assignments.filter((a) => a.status === 'In Progress').length;
  const completedCount = assignments.filter((a) => a.status === 'Completed').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Assignment Manager</h1>
          <p className="text-sm text-slate-600 mt-1">
            Organize coursework across Pending, In Progress, and Completed stages with deadline
            reminders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((p) => !p)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold shadow-sm hover:from-blue-700 hover:to-violet-700 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {showForm ? 'Close Form' : 'Add Assignment'}
        </button>
      </div>

      {upcomingReminders.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <Bell className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-950">
            <strong>Deadline Reminders ({upcomingReminders.length}):</strong>{' '}
            {upcomingReminders
              .map((a) => `${a.title} (${a.deadline < today ? 'Overdue' : `Due ${a.deadline}`})`)
              .join(' · ')}
          </div>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">New Assignment</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Assignment Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. DBMS Normalization Lab Report"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Subject Name
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Database Management Systems"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Description / Requirements
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include ER diagram, 3NF decomposition steps, and SQL queries..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Submission Deadline
              </label>
              <input
                type="date"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Priority Level
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'Low' | 'Medium' | 'High')}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <label className="flex items-center gap-2.5 py-2.5 cursor-pointer text-sm text-slate-700">
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600"
              />
              Enable deadline reminder
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Save Assignment
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Status Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              ['All', `All (${assignments.length})`],
              ['Pending', `Pending (${pendingCount})`],
              ['In Progress', `In Progress (${inProgressCount})`],
              ['Completed', `Completed (${completedCount})`],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === val
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Assignments List */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
          <CheckSquare className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-700">No assignments in this view</p>
          <p className="text-xs text-slate-500">
            Click &ldquo;Add Assignment&rdquo; to track your upcoming submissions.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {filtered.map((item) => {
            const isOverdue = item.status !== 'Completed' && item.deadline < today;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{item.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        item.priority === 'High'
                          ? 'text-red-700 font-semibold'
                          : item.priority === 'Medium'
                            ? 'text-amber-700 font-semibold'
                            : 'text-slate-600'
                      }
                    >
                      {item.priority} Priority
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono ${
                        isOverdue ? 'text-red-700 font-semibold' : ''
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      {item.deadline}
                      {isOverdue ? ' (Overdue)' : ''}
                    </span>
                  </div>
                  <h3
                    className={`text-base font-bold ${
                      item.status === 'Completed'
                        ? 'line-through text-slate-400'
                        : 'text-slate-900'
                    }`}
                  >
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleReminder(item)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer inline-flex items-center gap-1 ${
                      item.reminderEnabled
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-slate-200 text-slate-500'
                    }`}
                    title="Toggle deadline reminder"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    {item.reminderEnabled ? 'Reminder On' : 'Reminder Off'}
                  </button>

                  <select
                    value={item.status}
                    onChange={(e) =>
                      handleStatusChange(
                        item.id,
                        e.target.value as 'Pending' | 'In Progress' | 'Completed',
                      )
                    }
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white text-slate-800 cursor-pointer"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    aria-label="Delete assignment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
