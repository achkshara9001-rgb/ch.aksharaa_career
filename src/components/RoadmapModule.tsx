import React, { useState } from 'react';
import { Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { RoadmapPhase, RoadmapState, RoadmapTask, StudentProfile } from '../types/careeros';
import { apiRequest } from '../utils/api';

interface RoadmapModuleProps {
  profile: StudentProfile;
  roadmap: RoadmapState;
  onUpdateRoadmap: (roadmap: RoadmapState) => void;
  onToggleTask: (phaseId: string, taskId: string) => void;
}

export const RoadmapModule: React.FC<RoadmapModuleProps> = ({
  profile,
  roadmap,
  onUpdateRoadmap,
  onToggleTask,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPhaseId, setNewTaskPhaseId] = useState(roadmap.phases[0]?.id ?? '');
  const [newTaskType, setNewTaskType] = useState<RoadmapTask['type']>('build');

  const allTasks = roadmap.phases.flatMap((p) => p.tasks);
  const completedCount = allTasks.filter((t) => t.done).length;
  const totalHours = allTasks.reduce((acc, t) => acc + t.estimatedHours, 0);
  const completedHours = allTasks
    .filter((t) => t.done)
    .reduce((acc, t) => acc + t.estimatedHours, 0);
  const progressPct = allTasks.length
    ? Math.round((completedCount / allTasks.length) * 100)
    : 0;

  const generateOrAdapt = async (horizon: '3m' | '6m' | '12m') => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{
        adaptationNote: string;
        phases: RoadmapPhase[];
      }>('/api/roadmap/generate', {
        method: 'POST',
        body: JSON.stringify({
          profile,
          horizon,
          currentRoadmap: roadmap,
          completedCount,
          totalCount: allTasks.length,
        }),
      });
      onUpdateRoadmap({
        horizon,
        targetRole: profile.targetRole,
        lastAdaptedAt: new Date().toISOString().slice(0, 10),
        adaptationNote: data.adaptationNote,
        phases: data.phases,
      });
      if (data.phases[0]) {
        setNewTaskPhaseId(data.phases[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate adaptive roadmap.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    const targetPhaseId = newTaskPhaseId || roadmap.phases[0]?.id;
    if (!targetPhaseId) return;

    const updatedPhases = roadmap.phases.map((phase) =>
      phase.id === targetPhaseId
        ? {
            ...phase,
            tasks: [
              ...phase.tasks,
              {
                id: `task-${Date.now()}`,
                title: trimmed,
                type: newTaskType,
                estimatedHours: 3,
                done: false,
              },
            ],
          }
        : phase
    );
    onUpdateRoadmap({ ...roadmap, phases: updatedPhases });
    setNewTaskTitle('');
  };

  const handleDeleteTask = (phaseId: string, taskId: string) => {
    onUpdateRoadmap({
      ...roadmap,
      phases: roadmap.phases.map((p) =>
        p.id === phaseId ? { ...p, tasks: p.tasks.filter((t) => t.id !== taskId) } : p
      ),
    });
  };

  return (
    <div className="space-y-8">
      {/* Header & Horizon Segmented Control */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            02. Roadmap — Personalized Career Planner
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Structured {roadmap.horizon.toUpperCase()} execution plan for{' '}
            <span className="font-medium text-slate-900">{profile.targetRole}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            {(['3m', '6m', '12m'] as const).map((h) => (
              <button
                key={h}
                type="button"
                disabled={loading}
                onClick={() => generateOrAdapt(h)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roadmap.horizon === h
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {h === '3m' ? '3 Months' : h === '6m' ? '6 Months' : '12 Months'}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => generateOrAdapt(roadmap.horizon)}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            {loading ? 'Adapting...' : 'Adapt to Progress'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Progress Telemetry Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 items-center">
          <div>
            <div className="text-xs text-slate-500">Overall Completion</div>
            <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
              {progressPct}%
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Tasks Completed</div>
            <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
              {completedCount} / {allTasks.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Estimated Effort</div>
            <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
              {completedHours}h / {totalHours}h
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Last Adapted</div>
            <div className="text-sm font-medium text-slate-900 font-mono tabular-nums mt-1">
              {roadmap.lastAdaptedAt}
            </div>
          </div>
        </div>

        <div className="mt-5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-700 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <p className="mt-4 text-xs text-slate-600">
          <span className="font-medium text-slate-900">Adaptation note: </span>
          {roadmap.adaptationNote}
        </p>
      </section>

      {/* Quick Add Task */}
      <form
        onSubmit={handleAddTask}
        className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
      >
        <input
          type="text"
          placeholder="Add a custom daily or weekly task..."
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
        />
        <select
          value={newTaskPhaseId}
          onChange={(e) => setNewTaskPhaseId(e.target.value)}
          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
        >
          {roadmap.phases.map((p) => (
            <option key={p.id} value={p.id}>
              {p.phaseLabel}
            </option>
          ))}
        </select>
        <select
          value={newTaskType}
          onChange={(e) => setNewTaskType(e.target.value as RoadmapTask['type'])}
          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
        >
          <option value="learn">Learn</option>
          <option value="build">Build</option>
          <option value="apply">Apply</option>
          <option value="network">Network</option>
        </select>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Task
        </button>
      </form>

      {/* Phase Cards */}
      <div className="space-y-5">
        {roadmap.phases.map((phase) => {
          const phaseDone = phase.tasks.filter((t) => t.done).length;
          return (
            <section
              key={phase.id}
              className="bg-white border border-slate-200 rounded-lg p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <div className="text-xs font-mono tabular-nums text-blue-700 font-medium">
                    {phase.phaseLabel}
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900 mt-0.5">{phase.title}</h2>
                  <p className="text-sm text-slate-600 mt-1">{phase.focusOutcome}</p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <div className="text-xs font-mono tabular-nums text-slate-900 font-semibold">
                    {phaseDone} / {phase.tasks.length} tasks done
                  </div>
                  <div className="text-xs text-slate-500 mt-1 max-w-xs">
                    Weekly goal: {phase.weeklyGoal}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-100 mt-2">
                {phase.tasks.map((task) => (
                  <div
                    key={task.id}
                    className="py-3 flex items-start justify-between gap-4 hover:bg-slate-50/70 px-1 rounded transition-colors"
                  >
                    <label className="flex items-start gap-3 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() => onToggleTask(phase.id, task.id)}
                        className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                      />
                      <div>
                        <div
                          className={`text-sm font-medium ${
                            task.done ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                          <span className="capitalize">{task.type}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{task.estimatedHours} hrs</span>
                        </div>
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(phase.id, task.id)}
                      aria-label={`Remove ${task.title}`}
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
