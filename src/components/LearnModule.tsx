import React, { useState } from 'react';
import { ExternalLink, Loader2, Sparkles } from 'lucide-react';
import { LearningResource, SkillGapItem, StudentProfile } from '../types/careeros';
import { apiRequest } from '../utils/api';

interface LearnModuleProps {
  profile: StudentProfile;
  skillGaps: SkillGapItem[];
  resources: LearningResource[];
  onUpdateLearning: (gaps: SkillGapItem[], resources: LearningResource[]) => void;
  onResourceStatusChange: (resourceId: string, status: LearningResource['status']) => void;
}

export const LearnModule: React.FC<LearnModuleProps> = ({
  profile,
  skillGaps,
  resources,
  onUpdateLearning,
  onResourceStatusChange,
}) => {
  const [filter, setFilter] = useState<'all' | 'free' | 'in_progress' | 'completed'>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRefreshAnalysis = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{
        skillGaps: SkillGapItem[];
        learningResources: LearningResource[];
      }>('/api/learn/analyze', {
        method: 'POST',
        body: JSON.stringify({ profile }),
      });
      onUpdateLearning(data.skillGaps, data.learningResources);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run skill gap analysis.');
    } finally {
      setLoading(false);
    }
  };

  const filteredResources = resources.filter((res) => {
    if (filter === 'free') return res.cost === 'Free';
    if (filter === 'in_progress') return res.status === 'in_progress';
    if (filter === 'completed') return res.status === 'completed';
    return true;
  });

  const completedCount = resources.filter((r) => r.status === 'completed').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            03. Learn & Upskill — Skill Gap & Curriculum
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Diagnose gaps against <span className="font-medium text-slate-900">{profile.targetRole}</span> and complete curated free and certified courses. Completing any resource automatically updates your skill profile.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleRefreshAnalysis}
          className="px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {loading ? 'Analyzing Gaps...' : 'Analyze Skill Gaps with AI'}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Skill Gap Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Skill Gap Analysis</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Current proficiency compared to hiring bar for {profile.targetRole}
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {completedCount} / {resources.length} courses completed
          </span>
        </div>

        <div className="divide-y divide-slate-100 border-t border-slate-200">
          {skillGaps.map((gap) => {
            const currentPct = Math.min(100, Math.round((gap.currentLevel / 5) * 100));
            const targetPct = Math.min(100, Math.round((gap.targetLevel / 5) * 100));
            return (
              <div key={gap.skill} className="py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                <div className="lg:col-span-4">
                  <div className="text-sm font-semibold text-slate-900">{gap.skill}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Priority: <span className={gap.priority === 'High' ? 'text-amber-700 font-medium' : 'text-slate-700'}>{gap.priority}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Level {gap.currentLevel}/5 → {gap.targetLevel}/5
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <div className="relative h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-slate-300 rounded-full"
                      style={{ width: `${targetPct}%` }}
                    />
                    <div
                      className="absolute inset-y-0 left-0 bg-blue-700 rounded-full"
                      style={{ width: `${currentPct}%` }}
                    />
                  </div>
                </div>

                <div className="lg:col-span-4 text-xs text-slate-600 leading-relaxed">
                  {gap.reason}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Personalized Learning Plan */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            Personalized Learning Plan & Free Resources
          </h2>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
            {(
              [
                { id: 'all', label: 'All Resources' },
                { id: 'free', label: 'Free Only' },
                { id: 'in_progress', label: 'In Progress' },
                { id: 'completed', label: 'Completed' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredResources.map((res) => (
            <div
              key={res.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {res.provider} · {res.type}
                  </span>
                  <span className="font-mono tabular-nums">
                    {res.cost} · {res.duration}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 mt-1.5">{res.title}</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Builds skill: <span className="font-medium text-slate-900">{res.skillGained}</span>
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  Open Resource <ExternalLink className="w-3 h-3" />
                </a>

                <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                  {(['planned', 'in_progress', 'completed'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => onResourceStatusChange(res.id, status)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        res.status === status
                          ? status === 'completed'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status === 'planned'
                        ? 'Planned'
                        : status === 'in_progress'
                          ? 'Learning'
                          : 'Completed'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
