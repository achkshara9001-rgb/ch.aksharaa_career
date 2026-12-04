import React, { useState } from 'react';
import { Check, Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';
import { AptitudeAnswers, CareerOSState, CareerRecommendation, SkillItem, StudentProfile } from '../types/careeros';
import { apiRequest } from '../utils/api';

interface DiscoverModuleProps {
  profile: StudentProfile;
  aptitude: AptitudeAnswers;
  recommendations: CareerRecommendation[];
  onUpdateProfile: (profile: StudentProfile) => void;
  onUpdateAptitude: (aptitude: AptitudeAnswers) => void;
  onSetRecommendations: (recs: CareerRecommendation[]) => void;
  onAdoptTargetRole: (roleTitle: string) => void;
}

export const DiscoverModule: React.FC<DiscoverModuleProps> = ({
  profile,
  aptitude,
  recommendations,
  onUpdateProfile,
  onUpdateAptitude,
  onSetRecommendations,
  onAdoptTargetRole,
}) => {
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCategory, setNewSkillCategory] = useState<SkillItem['category']>('Technical');
  const [newInterest, setNewInterest] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    if (profile.skills.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkillName('');
      return;
    }
    const nextSkills: SkillItem[] = [
      ...profile.skills,
      {
        id: `skill-${Date.now()}`,
        name: trimmed,
        category: newSkillCategory,
        level: 3,
        verifiedBy: 'Self-reported',
      },
    ];
    onUpdateProfile({ ...profile, skills: nextSkills });
    setNewSkillName('');
  };

  const handleSkillLevelChange = (id: string, level: number) => {
    onUpdateProfile({
      ...profile,
      skills: profile.skills.map((s) => (s.id === id ? { ...s, level } : s)),
    });
  };

  const handleRemoveSkill = (id: string) => {
    onUpdateProfile({
      ...profile,
      skills: profile.skills.filter((s) => s.id !== id),
    });
  };

  const handleAddInterest = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newInterest.trim();
    if (!trimmed || profile.interests.includes(trimmed)) return;
    onUpdateProfile({
      ...profile,
      interests: [...profile.interests, trimmed],
    });
    setNewInterest('');
  };

  const handleRemoveInterest = (interest: string) => {
    onUpdateProfile({
      ...profile,
      interests: profile.interests.filter((i) => i !== interest),
    });
  };

  const handleRunDiscovery = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ recommendations: CareerRecommendation[] }>(
        '/api/discover/recommend',
        {
          method: 'POST',
          body: JSON.stringify({ profile, aptitude }),
        }
      );
      onSetRecommendations(data.recommendations);
      if (!profile.onboardingCompleted) {
        onUpdateProfile({ ...profile, onboardingCompleted: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run career discovery.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            01. Discover — AI Career Discovery
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Build your academic profile, calibrate your aptitude preferences, and generate matched career trajectories that feed directly into your roadmap and skill plan.
          </p>
        </div>
        <button
          onClick={handleRunDiscovery}
          disabled={loading}
          className="px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {loading ? 'Analyzing Profile...' : 'Run AI Career Discovery'}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Profile + Skills + Aptitude */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Student Onboarding & Profile */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Student Profile & Goals</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes sync immediately to your resume, portfolio, and job matches
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">University</label>
              <input
                type="text"
                value={profile.university}
                onChange={(e) => onUpdateProfile({ ...profile, university: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Degree & Major</label>
              <input
                type="text"
                value={profile.degree}
                onChange={(e) => onUpdateProfile({ ...profile, degree: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Graduation Year</label>
              <input
                type="text"
                value={profile.graduationYear}
                onChange={(e) => onUpdateProfile({ ...profile, graduationYear: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Career Objective & Timeline
            </label>
            <textarea
              rows={2}
              value={profile.goals}
              onChange={(e) => onUpdateProfile({ ...profile, goals: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          {/* Interests */}
          <div className="pt-4 border-t border-slate-200">
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Focus Interests
            </label>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-700 mb-3">
              {profile.interests.map((item, idx) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  {idx > 0 && <span className="text-slate-300" aria-hidden="true">/</span>}
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveInterest(item)}
                    aria-label={`Remove ${item}`}
                    className="text-slate-400 hover:text-red-600 text-xs cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <form onSubmit={handleAddInterest} className="flex gap-2">
              <input
                type="text"
                placeholder="Add interest (e.g. Robotics, FinTech)"
                value={newInterest}
                onChange={(e) => setNewInterest(e.target.value)}
                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add Interest
              </button>
            </form>
          </div>
        </section>

        {/* Aptitude Assessment */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Career Aptitude Assessment</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tell CareerOS how you think, build, and collaborate
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              1. Preferred Work Style
            </label>
            <select
              value={aptitude.workStyle}
              onChange={(e) => onUpdateAptitude({ ...aptitude, workStyle: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            >
              <option value="Rapid prototyping paired with structured user validation">
                Rapid prototyping paired with structured user validation
              </option>
              <option value="Deep research, mathematical modeling, and experimentation">
                Deep research, mathematical modeling, and experimentation
              </option>
              <option value="Architecting reliable systems, APIs, and infrastructure">
                Architecting reliable systems, APIs, and infrastructure
              </option>
              <option value="Cross-functional product strategy and user discovery">
                Cross-functional product strategy and user discovery
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              2. Problem Preference
            </label>
            <select
              value={aptitude.problemPreference}
              onChange={(e) => onUpdateAptitude({ ...aptitude, problemPreference: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            >
              <option value="Bridging complex backend intelligence with intuitive visual workflows">
                Bridging complex backend intelligence with intuitive visual workflows
              </option>
              <option value="Optimizing throughput, databases, and distributed reliability">
                Optimizing throughput, databases, and distributed reliability
              </option>
              <option value="Training, evaluating, and fine-tuning predictive models">
                Training, evaluating, and fine-tuning predictive models
              </option>
              <option value="Crafting accessible, responsive frontend experiences">
                Crafting accessible, responsive frontend experiences
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              3. Learning & Execution Rhythm
            </label>
            <select
              value={aptitude.learningPace}
              onChange={(e) => onUpdateAptitude({ ...aptitude, learningPace: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            >
              <option value="Project-first learning (build while reading documentation)">
                Project-first learning (build while reading documentation)
              </option>
              <option value="Theory-first mastery (textbooks, lectures, then implementation)">
                Theory-first mastery (textbooks, lectures, then implementation)
              </option>
              <option value="Collaborative sprint learning (hackathons and peer reviews)">
                Collaborative sprint learning (hackathons and peer reviews)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              4. Ideal Team Environment
            </label>
            <input
              type="text"
              value={aptitude.teamEnvironment}
              onChange={(e) => onUpdateAptitude({ ...aptitude, teamEnvironment: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              5. Domain Impact Focus
            </label>
            <input
              type="text"
              value={aptitude.impactFocus}
              onChange={(e) => onUpdateAptitude({ ...aptitude, impactFocus: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
        </section>
      </div>

      {/* Current Skill Inventory Table */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Skill Baseline Inventory</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust your proficiency (1 = Beginner, 5 = Production Fluent) or add new skills
            </p>
          </div>

          <form onSubmit={handleAddSkill} className="flex flex-wrap sm:flex-nowrap gap-2">
            <input
              type="text"
              placeholder="Skill name (e.g. Python, Docker)"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
            <select
              value={newSkillCategory}
              onChange={(e) => setNewSkillCategory(e.target.value as SkillItem['category'])}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            >
              <option value="Technical">Technical</option>
              <option value="Core">Core</option>
              <option value="Design">Design</option>
              <option value="Tooling">Tooling</option>
              <option value="Soft">Soft</option>
            </select>
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Skill
            </button>
          </form>
        </div>

        <div className="overflow-x-auto border-t border-slate-200">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 font-medium">
                <th className="py-2.5 pr-4">Skill</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Source</th>
                <th className="py-2.5 px-4 text-right">Level (1–5)</th>
                <th className="py-2.5 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {profile.skills.map((skill) => (
                <tr key={skill.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{skill.name}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-500">{skill.category}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-500">
                    {skill.verifiedBy || 'Self-reported'}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => handleSkillLevelChange(skill.id, lvl)}
                          className={`w-6 h-6 text-xs font-mono tabular-nums rounded transition-colors cursor-pointer ${
                            lvl <= skill.level
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="py-2.5 pl-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveSkill(skill.id)}
                      aria-label={`Delete ${skill.name}`}
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* AI Career Recommendations */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recommended Career Paths
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Adopt any path as your active target to recalibrate your Roadmap, Skill Gaps, and Jobs feed
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Active target: {profile.targetRole}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {recommendations.map((rec) => {
            const isAdopted =
              profile.targetRole.toLowerCase() === rec.title.toLowerCase();
            return (
              <div
                key={rec.id}
                className={`bg-white border rounded-lg p-6 flex flex-col justify-between transition-colors ${
                  isAdopted ? 'border-blue-700' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                    <span className="font-mono tabular-nums text-blue-700 font-semibold">
                      {rec.matchPercent}% Fit
                    </span>
                    <span>{rec.typicalSalaryRange}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{rec.title}</h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{rec.whyItFits}</p>

                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs">
                    <div>
                      <span className="font-medium text-slate-700">Required: </span>
                      <span className="text-slate-600">{rec.requiredSkills.join(' · ')}</span>
                    </div>
                    <div>
                      <span className="font-medium text-amber-700">To build next: </span>
                      <span className="text-slate-600">
                        {rec.missingSkills.length ? rec.missingSkills.join(' · ') : 'Core baseline met'}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-slate-700">First step: </span>
                      <span className="text-slate-600">{rec.firstStep}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 truncate">{rec.growthOutlook}</span>
                  <button
                    type="button"
                    onClick={() => onAdoptTargetRole(rec.title)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                      isAdopted
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isAdopted ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Active Target
                      </>
                    ) : (
                      'Adopt Path'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
