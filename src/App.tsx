import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CalendarClock,
  Compass,
  FolderKanban,
  LayoutGrid,
  Map,
  Menu,
  RotateCcw,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import { DiscoverModule } from './components/DiscoverModule';
import { IdentityModule } from './components/IdentityModule';
import { JobsModule } from './components/JobsModule';
import { LearnModule } from './components/LearnModule';
import { OpportunitiesModule } from './components/OpportunitiesModule';
import { OverviewModule } from './components/OverviewModule';
import { ResilientImage } from './components/ResilientImage';
import { RoadmapModule } from './components/RoadmapModule';
import { ShowcaseModule } from './components/ShowcaseModule';
import { VisualStudioModule } from './components/VisualStudioModule';
import {
  AptitudeAnswers,
  CareerModuleId,
  CareerOSState,
  CareerRecommendation,
  IdentityState,
  LearningResource,
  OpportunityItem,
  ProjectItem,
  RoadmapState,
  SkillGapItem,
  StudentProfile,
  VisualStudioAsset,
} from './types/careeros';
import { apiRequest } from './utils/api';

const NAV_ITEMS: {
  id: CareerModuleId;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'discover', label: '01. Discover', icon: Compass },
  { id: 'roadmap', label: '02. Roadmap', icon: Map },
  { id: 'learn', label: '03. Learn & Upskill', icon: BookOpen },
  { id: 'showcase', label: '04. Build & Showcase', icon: FolderKanban },
  { id: 'opportunities', label: '05. Opportunities', icon: CalendarClock },
  { id: 'identity', label: '06. Identity', icon: UserCheck },
  { id: 'jobs', label: '07. Jobs & Prep', icon: Briefcase },
  { id: 'studio', label: 'Visual Studio', icon: Wand2 },
];

export default function App() {
  const [state, setState] = useState<CareerOSState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<CareerModuleId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [studioTarget, setStudioTarget] = useState<{
    url: string;
    label: string;
    onApplyBack?: (newImageUrl: string) => void;
  } | null>(null);

  useEffect(() => {
    apiRequest<CareerOSState>('/api/state')
      .then((data) => {
        setState(data);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(err instanceof Error ? err.message : 'Unable to load CareerOS state.');
        setLoading(false);
      });
  }, []);

  const persistState = useCallback((updater: (prev: CareerOSState) => CareerOSState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void apiRequest<CareerOSState>('/api/state', {
        method: 'PUT',
        body: JSON.stringify(next),
      }).catch(() => {
        // Silent background save fallback
      });
      return next;
    });
  }, []);

  const handleResetDemo = async () => {
    try {
      const fresh = await apiRequest<CareerOSState>('/api/state/reset', {
        method: 'POST',
      });
      setState(fresh);
      setStudioTarget(null);
      setActiveModule('overview');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to reset workspace.');
    }
  };

  const handleToggleTask = (phaseId: string, taskId: string) => {
    persistState((prev) => ({
      ...prev,
      roadmap: {
        ...prev.roadmap,
        phases: prev.roadmap.phases.map((phase) =>
          phase.id === phaseId
            ? {
                ...phase,
                tasks: phase.tasks.map((task) =>
                  task.id === taskId ? { ...task, done: !task.done } : task
                ),
              }
            : phase
        ),
      },
    }));
  };

  const handleResourceStatusChange = (
    resourceId: string,
    status: LearningResource['status']
  ) => {
    persistState((prev) => {
      const targetResource = prev.learningResources.find((r) => r.id === resourceId);
      let nextSkills = prev.profile.skills;

      // Completing a course automatically adds or advances that skill in the student's profile
      if (targetResource && status === 'completed') {
        const skillName = targetResource.skillGained;
        const existing = nextSkills.find(
          (s) => s.name.toLowerCase() === skillName.toLowerCase()
        );
        if (existing) {
          nextSkills = nextSkills.map((s) =>
            s.id === existing.id
              ? {
                  ...s,
                  level: Math.min(5, Math.max(s.level, 3) + (s.level < 4 ? 1 : 0)),
                  verifiedBy: targetResource.provider,
                }
              : s
          );
        } else {
          nextSkills = [
            ...nextSkills,
            {
              id: `skill-${Date.now()}`,
              name: skillName,
              category: 'Technical',
              level: 3,
              verifiedBy: targetResource.provider,
            },
          ];
        }
      }

      return {
        ...prev,
        profile: { ...prev.profile, skills: nextSkills },
        learningResources: prev.learningResources.map((r) =>
          r.id === resourceId ? { ...r, status } : r
        ),
      };
    });
  };

  const handleAdoptTargetRole = (roleTitle: string) => {
    persistState((prev) => ({
      ...prev,
      profile: { ...prev.profile, targetRole: roleTitle },
      roadmap: { ...prev.roadmap, targetRole: roleTitle },
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <div className="h-5 w-32 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-3/4 bg-slate-100 rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md bg-white border border-red-200 rounded-lg p-6 space-y-3">
          <h1 className="text-lg font-semibold text-slate-900">CareerOS Unavailable</h1>
          <p className="text-sm text-red-700">{loadError || 'Unable to initialize workspace.'}</p>
        </div>
      </div>
    );
  }

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeModule)?.label ?? 'Overview';

  const starterVisualAssets: VisualStudioAsset[] = [
    {
      id: 'starter-portrait',
      label: 'Student Portrait',
      url: state.profile.avatarUrl,
      source: 'starter',
    },
    {
      id: 'starter-dashboard',
      label: 'Project UI Mockup',
      url:
        state.projects[0]?.imageUrl ||
        '/src/assets/images/project_showcase_dashboard_1796364254468.jpg',
      source: 'starter',
    },
    {
      id: 'starter-workspace',
      label: 'Portfolio Banner',
      url: state.identity.portfolioBannerUrl,
      source: 'starter',
    },
    {
      id: 'starter-hackathon',
      label: 'Hackathon Team',
      url: '/src/assets/images/hackathon_team_collab_1796364255355.jpg',
      source: 'starter',
    },
  ];

  const handleNavigate = (mod: CareerModuleId) => {
    setActiveModule(mod);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-5 h-14 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => handleNavigate('overview')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            CareerOS
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-md overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
              <ResilientImage
                src={state.profile.avatarUrl}
                alt={state.profile.name}
                className="w-full h-full object-cover"
                fallbackLabel={state.profile.name}
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {state.profile.name}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {state.profile.targetRole}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Reset Workspace
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="px-5 h-14 flex items-center justify-between border-b border-slate-200">
              <span className="text-lg font-bold tracking-tight text-slate-900">CareerOS</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Workspace Header */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
              <span className="font-medium text-slate-900 lg:hidden">CareerOS</span>
              <span className="lg:hidden" aria-hidden="true">/</span>
              <span className="hidden lg:inline">Workspace</span>
              <span className="hidden lg:inline" aria-hidden="true">/</span>
              <span className="text-slate-700 font-medium truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-500 truncate max-w-[260px]">
              Target: <span className="text-slate-800 font-medium">{state.profile.targetRole}</span>
            </span>
            {activeModule !== 'studio' ? (
              <button
                type="button"
                onClick={() => handleNavigate('studio')}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" /> Visual Studio
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('overview')}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                Back to Overview
              </button>
            )}
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeModule === 'overview' && (
            <OverviewModule
              state={state}
              onNavigate={handleNavigate}
              onToggleTask={handleToggleTask}
            />
          )}

          {activeModule === 'discover' && (
            <DiscoverModule
              profile={state.profile}
              aptitude={state.aptitude}
              recommendations={state.recommendations}
              onUpdateProfile={(profile: StudentProfile) =>
                persistState((prev) => ({ ...prev, profile }))
              }
              onUpdateAptitude={(aptitude: AptitudeAnswers) =>
                persistState((prev) => ({ ...prev, aptitude }))
              }
              onSetRecommendations={(recommendations: CareerRecommendation[]) =>
                persistState((prev) => ({ ...prev, recommendations }))
              }
              onAdoptTargetRole={handleAdoptTargetRole}
            />
          )}

          {activeModule === 'roadmap' && (
            <RoadmapModule
              profile={state.profile}
              roadmap={state.roadmap}
              onUpdateRoadmap={(roadmap: RoadmapState) =>
                persistState((prev) => ({ ...prev, roadmap }))
              }
              onToggleTask={handleToggleTask}
            />
          )}

          {activeModule === 'learn' && (
            <LearnModule
              profile={state.profile}
              skillGaps={state.skillGaps}
              resources={state.learningResources}
              onUpdateLearning={(
                skillGaps: SkillGapItem[],
                learningResources: LearningResource[]
              ) => persistState((prev) => ({ ...prev, skillGaps, learningResources }))}
              onResourceStatusChange={handleResourceStatusChange}
            />
          )}

          {activeModule === 'showcase' && (
            <ShowcaseModule
              profile={state.profile}
              skillGaps={state.skillGaps}
              projects={state.projects}
              onAddProject={(project: ProjectItem) =>
                persistState((prev) => ({ ...prev, projects: [project, ...prev.projects] }))
              }
              onUpdateProject={(project: ProjectItem) =>
                persistState((prev) => ({
                  ...prev,
                  projects: prev.projects.map((p) => (p.id === project.id ? project : p)),
                }))
              }
              onOpenInVisualStudio={(url, label, projectId) => {
                setStudioTarget({
                  url,
                  label,
                  onApplyBack: projectId
                    ? (newUrl) =>
                        persistState((prev) => ({
                          ...prev,
                          projects: prev.projects.map((p) =>
                            p.id === projectId ? { ...p, imageUrl: newUrl } : p
                          ),
                        }))
                    : undefined,
                });
                handleNavigate('studio');
              }}
            />
          )}

          {activeModule === 'opportunities' && (
            <OpportunitiesModule
              profile={state.profile}
              opportunities={state.opportunities}
              onSetOpportunities={(opportunities: OpportunityItem[]) =>
                persistState((prev) => ({ ...prev, opportunities }))
              }
              onToggleOpportunityFlag={(id, field) =>
                persistState((prev) => ({
                  ...prev,
                  opportunities: prev.opportunities.map((o) =>
                    o.id === id ? { ...o, [field]: !o[field] } : o
                  ),
                }))
              }
            />
          )}

          {activeModule === 'identity' && (
            <IdentityModule
              profile={state.profile}
              projects={state.projects}
              identity={state.identity}
              onUpdateProfile={(profile: StudentProfile) =>
                persistState((prev) => ({ ...prev, profile }))
              }
              onUpdateIdentity={(identity: IdentityState) =>
                persistState((prev) => ({ ...prev, identity }))
              }
              onOpenInVisualStudio={(url, label, target) => {
                setStudioTarget({
                  url,
                  label,
                  onApplyBack: (newUrl) =>
                    persistState((prev) =>
                      target === 'avatar'
                        ? { ...prev, profile: { ...prev.profile, avatarUrl: newUrl } }
                        : {
                            ...prev,
                            identity: { ...prev.identity, portfolioBannerUrl: newUrl },
                          }
                    ),
                });
                handleNavigate('studio');
              }}
            />
          )}

          {activeModule === 'jobs' && (
            <JobsModule
              profile={state.profile}
              experiences={state.identity.resumeExperiences}
              projects={state.projects}
              jobs={state.jobs}
              onToggleJobFlag={(id, field) =>
                persistState((prev) => ({
                  ...prev,
                  jobs: prev.jobs.map((j) =>
                    j.id === id ? { ...j, [field]: !j[field] } : j
                  ),
                }))
              }
            />
          )}

          {activeModule === 'studio' && (
            <VisualStudioModule
              initialAsset={studioTarget}
              starterAssets={starterVisualAssets}
              onSaveEditedAsset={(newUrl, label) => {
                if (label === 'Student Portrait') {
                  persistState((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, avatarUrl: newUrl },
                  }));
                } else if (label === 'Portfolio Banner') {
                  persistState((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, portfolioBannerUrl: newUrl },
                  }));
                } else if (state.projects[0]) {
                  persistState((prev) => ({
                    ...prev,
                    projects: prev.projects.map((p, idx) =>
                      idx === 0 ? { ...p, imageUrl: newUrl } : p
                    ),
                  }));
                }
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
