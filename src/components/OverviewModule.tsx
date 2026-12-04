import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CalendarClock,
  Compass,
  FolderKanban,
  Map,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { CareerModuleId, CareerOSState } from '../types/careeros';
import { ResilientImage } from './ResilientImage';

interface OverviewModuleProps {
  state: CareerOSState;
  onNavigate: (module: CareerModuleId) => void;
  onToggleTask: (phaseId: string, taskId: string) => void;
}

export const OverviewModule: React.FC<OverviewModuleProps> = ({
  state,
  onNavigate,
  onToggleTask,
}) => {
  const allTasks = state.roadmap.phases.flatMap((phase) =>
    phase.tasks.map((task) => ({ ...task, phaseId: phase.id, phaseLabel: phase.phaseLabel }))
  );
  const completedTasks = allTasks.filter((t) => t.done).length;
  const taskCompletionPct = allTasks.length
    ? Math.round((completedTasks / allTasks.length) * 100)
    : 0;

  const completedCourses = state.learningResources.filter((r) => r.status === 'completed').length;
  const publishedProjects = state.projects.filter((p) => p.publishedToPortfolio).length;
  const savedOpps = state.opportunities.filter((o) => o.saved || o.reminderSet).length;
  const appliedJobs = state.jobs.filter((j) => j.applied).length;

  const nextTasks = allTasks.filter((t) => !t.done).slice(0, 4);
  const topRecommendation = state.recommendations[0];
  const upcomingOpportunities = [...state.opportunities]
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 3);

  const stageItems: {
    id: CareerModuleId;
    num: string;
    label: string;
    metric: string;
    detail: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      id: 'discover',
      num: '01',
      label: 'Discover',
      metric: topRecommendation ? `${topRecommendation.matchPercent}% fit` : 'Ready',
      detail: state.profile.targetRole,
      icon: Compass,
    },
    {
      id: 'roadmap',
      num: '02',
      label: 'Roadmap',
      metric: `${completedTasks}/${allTasks.length} tasks`,
      detail: `${state.roadmap.horizon.toUpperCase()} active plan`,
      icon: Map,
    },
    {
      id: 'learn',
      num: '03',
      label: 'Learn & Upskill',
      metric: `${completedCourses}/${state.learningResources.length} done`,
      detail: `${state.skillGaps.length} tracked skill gaps`,
      icon: BookOpen,
    },
    {
      id: 'showcase',
      num: '04',
      label: 'Build & Showcase',
      metric: `${publishedProjects} published`,
      detail: `${state.projects.length} total projects`,
      icon: FolderKanban,
    },
    {
      id: 'opportunities',
      num: '05',
      label: 'Opportunities',
      metric: `${savedOpps} tracked`,
      detail: `${state.opportunities.length} matched events`,
      icon: CalendarClock,
    },
    {
      id: 'identity',
      num: '06',
      label: 'Identity',
      metric: `${state.identity.resumeExperiences.length} roles`,
      detail: 'Resume, LinkedIn & Portfolio',
      icon: UserCheck,
    },
    {
      id: 'jobs',
      num: '07',
      label: 'Jobs & Prep',
      metric: `${appliedJobs} applied`,
      detail: `${state.jobs.length} matched roles`,
      icon: Briefcase,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Executive Student Focus Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-3">
              <span>{state.profile.university}</span>
              <span aria-hidden="true">·</span>
              <span>{state.profile.degree}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Class of {state.profile.graduationYear}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 mb-2">
              {state.profile.name} — {state.profile.targetRole}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
              {state.profile.goals}
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <div className="text-xs text-slate-500">Roadmap Progress</div>
                <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                  {taskCompletionPct}%
                </div>
              </div>
              <div className="h-8 w-px bg-slate-200 hidden sm:block" />
              <div>
                <div className="text-xs text-slate-500">Verified Skills</div>
                <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                  {state.profile.skills.length}
                </div>
              </div>
              <div className="h-8 w-px bg-slate-200 hidden sm:block" />
              <div>
                <div className="text-xs text-slate-500">Portfolio Projects</div>
                <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                  {state.projects.length}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => onNavigate('roadmap')}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Continue Roadmap
              </button>
              <button
                onClick={() => onNavigate('studio')}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                Live Visual Studio
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="h-44 lg:h-full min-h-[180px] relative bg-slate-100">
            <ResilientImage
              src={state.identity.portfolioBannerUrl}
              alt="Student engineering workspace"
              className="w-full h-full object-cover"
              fallbackLabel="Portfolio Workspace"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex flex-col justify-end p-5">
              <div className="text-xs text-slate-200 font-medium">Connected Identity</div>
              <div className="text-sm font-semibold text-white mt-0.5 truncate">
                github.com/{state.profile.githubUsername}
              </div>
              <button
                onClick={() => onNavigate('identity')}
                className="mt-3 self-start text-xs font-medium text-white underline underline-offset-4 hover:text-blue-200 cursor-pointer"
              >
                Preview Portfolio & Resume
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Connected Operating System Pipeline */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Connected Career Pipeline
          </h2>
          <span className="text-xs text-slate-500">
            Updates in any module sync automatically across your OS
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {stageItems.map((stage) => {
            const Icon = stage.icon;
            return (
              <button
                key={stage.id}
                onClick={() => onNavigate(stage.id)}
                className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-lg p-4 transition-colors group cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <span className="font-mono tabular-nums">{stage.num}</span>
                    <Icon className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-colors" />
                  </div>
                  <div className="text-sm font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                    {stage.label}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-blue-700 mt-1">
                    {stage.metric}
                  </div>
                </div>
                <div className="text-xs text-slate-500 mt-3 pt-2 border-t border-slate-100 truncate">
                  {stage.detail}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Actionable Execution Grid: Active Tasks & Upcoming Deadlines */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Next Roadmap Tasks</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Check off tasks here or adapt your {state.roadmap.horizon} plan inside Roadmap
              </p>
            </div>
            <button
              onClick={() => onNavigate('roadmap')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Planner <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {nextTasks.length === 0 ? (
            <div className="py-8 text-center border-t border-slate-100">
              <p className="text-sm text-slate-600">All current roadmap tasks are completed.</p>
              <button
                onClick={() => onNavigate('roadmap')}
                className="mt-3 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer"
              >
                Adapt Next Sprint
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 border-t border-slate-100">
              {nextTasks.map((task) => (
                <label
                  key={task.id}
                  className="flex items-start gap-3 py-3.5 cursor-pointer hover:bg-slate-50/70 px-1 rounded transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => onToggleTask(task.phaseId, task.id)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600 cursor-pointer"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-900">{task.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                      <span>{task.phaseLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{task.type}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{task.estimatedHours}h</span>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Deadlines & Skill Priorities</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Upcoming events matched to {state.profile.targetRole}
              </p>
            </div>
            <button
              onClick={() => onNavigate('opportunities')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              All Events <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {upcomingOpportunities.map((opp) => (
              <div key={opp.id} className="py-3.5 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 truncate">{opp.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {opp.category} · {opp.format} · {opp.organizer}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono tabular-nums text-amber-700 font-medium">
                    Due {opp.deadline}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                    {opp.matchScore}% match
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-200 flex items-center justify-between">
            <div className="text-xs text-slate-600">
              Top gap:{' '}
              <span className="font-medium text-slate-900">
                {state.skillGaps[0]?.skill ?? 'All core skills covered'}
              </span>
            </div>
            <button
              onClick={() => onNavigate('learn')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Close Skill Gap
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
