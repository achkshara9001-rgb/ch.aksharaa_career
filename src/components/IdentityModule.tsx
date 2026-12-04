import React, { useState } from 'react';
import { Download, Loader2, Printer, Sparkles, Wand2 } from 'lucide-react';
import { IdentityState, ProjectItem, StudentProfile } from '../types/careeros';
import { apiRequest } from '../utils/api';
import { ResilientImage } from './ResilientImage';

interface IdentityModuleProps {
  profile: StudentProfile;
  projects: ProjectItem[];
  identity: IdentityState;
  onUpdateProfile: (profile: StudentProfile) => void;
  onUpdateIdentity: (identity: IdentityState) => void;
  onOpenInVisualStudio: (imageUrl: string, label: string, target: 'avatar' | 'banner') => void;
}

export const IdentityModule: React.FC<IdentityModuleProps> = ({
  profile,
  projects,
  identity,
  onUpdateProfile,
  onUpdateIdentity,
  onOpenInVisualStudio,
}) => {
  const [subTab, setSubTab] = useState<'resume' | 'linkedin' | 'portfolio' | 'github'>('resume');
  const [loadingAi, setLoadingAi] = useState(false);
  const [loadingGithub, setLoadingGithub] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const publishedProjects = projects.filter((p) => p.publishedToPortfolio);

  const handleOptimizeIdentity = async () => {
    setLoadingAi(true);
    setError(null);
    try {
      const data = await apiRequest<{
        professionalSummary: string;
        linkedinHeadline: string;
        linkedinAbout: string;
        linkedinSuggestions: string[];
        improvedBullets: { experienceId: string; bullets: string[] }[];
      }>('/api/identity/optimize', {
        method: 'POST',
        body: JSON.stringify({
          profile,
          projects,
          experiences: identity.resumeExperiences,
        }),
      });

      onUpdateProfile({ ...profile, summary: data.professionalSummary });

      const updatedExperiences = identity.resumeExperiences.map((exp) => {
        const match = data.improvedBullets.find((b) => b.experienceId === exp.id);
        return match ? { ...exp, bullets: match.bullets } : exp;
      });

      onUpdateIdentity({
        ...identity,
        resumeExperiences: updatedExperiences,
        linkedinHeadline: data.linkedinHeadline,
        linkedinAbout: data.linkedinAbout,
        linkedinSuggestions: data.linkedinSuggestions,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to optimize professional identity.');
    } finally {
      setLoadingAi(false);
    }
  };

  const handleAnalyzeGithub = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingGithub(true);
    setError(null);
    try {
      const result = await apiRequest<
        NonNullable<IdentityState['githubAnalysis']> & { notice?: string }
      >('/api/identity/github', {
        method: 'POST',
        body: JSON.stringify({
          username: profile.githubUsername,
          targetRole: profile.targetRole,
        }),
      });
      onUpdateIdentity({
        ...identity,
        githubAnalysis: {
          username: result.username,
          publicRepos: result.publicRepos,
          topLanguages: result.topLanguages,
          strengths: result.strengths,
          recommendations: result.recommendations,
          analyzedAt: result.analyzedAt,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze GitHub profile.');
    } finally {
      setLoadingGithub(false);
    }
  };

  const handleDownloadPortfolioHtml = () => {
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${profile.name} — Portfolio</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 880px; margin: 48px auto; padding: 0 24px; color: #0f172a; line-height: 1.6; }
    h1 { font-size: 2rem; margin-bottom: 4px; }
    .meta { color: #475569; font-size: 0.9rem; margin-bottom: 24px; }
    .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin-bottom: 16px; }
    .accent { color: ${identity.portfolioAccent}; font-weight: 600; }
  </style>
</head>
<body>
  <header>
    <p class="accent">${profile.targetRole}</p>
    <h1>${profile.name}</h1>
    <p class="meta">${profile.university} · ${profile.degree} · Class of ${profile.graduationYear}</p>
    <p>${identity.portfolioBio}</p>
  </header>
  <section>
    <h2>Featured Projects</h2>
    ${publishedProjects
      .map(
        (p) => `<div class="card">
      <h3>${p.title}</h3>
      <p>${p.description}</p>
      <p><small>${p.techStack.join(' · ')}</small></p>
    </div>`
      )
      .join('')}
  </section>
  <section>
    <h2>Skills</h2>
    <p>${profile.skills.map((s) => s.name).join(' · ')}</p>
  </section>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.name.toLowerCase().replace(/\s+/g, '-')}-portfolio.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            06. Professional Identity — Resume, LinkedIn & Portfolio
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Every skill and shipped project flows into an ATS-ready resume, optimized LinkedIn copy, live portfolio site, and GitHub engineering audit.
          </p>
        </div>

        <button
          type="button"
          disabled={loadingAi}
          onClick={handleOptimizeIdentity}
          className="px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loadingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {loadingAi ? 'Optimizing Copy...' : 'AI Optimize Resume & LinkedIn'}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
        {(
          [
            { id: 'resume', label: 'AI Resume Builder' },
            { id: 'linkedin', label: 'LinkedIn Optimizer' },
            { id: 'portfolio', label: 'Portfolio Website' },
            { id: 'github', label: 'GitHub Analyzer' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. AI Resume Builder */}
      {subTab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Resume Controls</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Edit summary or print a clean single-page PDF
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Professional Summary
              </label>
              <textarea
                rows={4}
                value={profile.summary}
                onChange={(e) => onUpdateProfile({ ...profile, summary: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Includes {publishedProjects.length} published projects & {profile.skills.length} skills
              </span>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
            </div>
          </div>

          {/* ATS Resume Sheet */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-8 space-y-6">
            <div className="border-b border-slate-300 pb-4">
              <h2 className="text-2xl font-bold text-slate-900">{profile.name}</h2>
              <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-x-2 gap-y-1">
                <span>{profile.location}</span>
                <span aria-hidden="true">·</span>
                <span>{profile.email}</span>
                <span aria-hidden="true">·</span>
                <span>github.com/{profile.githubUsername}</span>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase mb-1.5">
                Summary
              </h3>
              <p className="text-sm text-slate-800 leading-relaxed">{profile.summary}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase mb-1.5">
                Education
              </h3>
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-slate-900">
                  {profile.university} — {profile.degree}
                </span>
                <span className="font-mono tabular-nums text-xs text-slate-600">
                  Expected {profile.graduationYear}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase mb-2">
                Experience
              </h3>
              <div className="space-y-4">
                {identity.resumeExperiences.map((exp) => (
                  <div key={exp.id}>
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold text-slate-900">
                        {exp.role} — {exp.organization}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-600">
                        {exp.period}
                      </span>
                    </div>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700 list-disc list-inside leading-relaxed">
                      {exp.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase mb-2">
                Selected Projects
              </h3>
              <div className="space-y-3">
                {publishedProjects.map((proj) => (
                  <div key={proj.id}>
                    <div className="text-sm font-semibold text-slate-900">
                      {proj.title}{' '}
                      <span className="font-normal text-xs text-slate-500">
                        ({proj.techStack.join(', ')})
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-0.5">{proj.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase mb-1.5">
                Technical Skills
              </h3>
              <p className="text-xs text-slate-800">
                {profile.skills.map((s) => s.name).join(' · ')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. LinkedIn Optimizer */}
      {subTab === 'linkedin' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">LinkedIn Profile Copy</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Headline</label>
              <input
                type="text"
                value={identity.linkedinHeadline}
                onChange={(e) =>
                  onUpdateIdentity({ ...identity, linkedinHeadline: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">About Section</label>
              <textarea
                rows={5}
                value={identity.linkedinAbout}
                onChange={(e) =>
                  onUpdateIdentity({ ...identity, linkedinAbout: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              AI Improvement Suggestions
            </h2>
            <ul className="space-y-3 text-sm text-slate-700 divide-y divide-slate-100">
              {identity.linkedinSuggestions.map((item, idx) => (
                <li key={idx} className="pt-3 first:pt-0 leading-relaxed">
                  {idx + 1}. {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 3. Portfolio Website Generator */}
      {subTab === 'portfolio' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Portfolio Bio
                </label>
                <input
                  type="text"
                  value={identity.portfolioBio}
                  onChange={(e) =>
                    onUpdateIdentity({ ...identity, portfolioBio: e.target.value })
                  }
                  className="w-80 max-w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Accent Color
                </label>
                <input
                  type="color"
                  value={identity.portfolioAccent}
                  onChange={(e) =>
                    onUpdateIdentity({ ...identity, portfolioAccent: e.target.value })
                  }
                  className="h-8 w-12 rounded border border-slate-300 cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onOpenInVisualStudio(profile.avatarUrl, 'Profile Headshot', 'avatar')
                }
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" /> Edit Headshot with Voice
              </button>
              <button
                type="button"
                onClick={handleDownloadPortfolioHtml}
                className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export portfolio.html
              </button>
            </div>
          </div>

          {/* Live Portfolio Site Preview */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="h-56 relative bg-slate-100">
              <ResilientImage
                src={identity.portfolioBannerUrl}
                alt="Portfolio workspace banner"
                className="w-full h-full object-cover"
                fallbackLabel="Portfolio Banner"
              />
              <button
                type="button"
                onClick={() =>
                  onOpenInVisualStudio(identity.portfolioBannerUrl, 'Portfolio Banner', 'banner')
                }
                className="absolute top-3 right-3 px-3 py-1.5 text-xs font-medium text-white bg-slate-900/85 hover:bg-slate-900 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" /> Point & Edit Banner
              </button>
            </div>
            <div className="p-8 max-w-4xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 -mt-16 mb-6 relative z-10">
                <div className="w-24 h-24 rounded-lg overflow-hidden border-4 border-white bg-slate-100 shadow-sm shrink-0">
                  <ResilientImage
                    src={profile.avatarUrl}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                    fallbackLabel={profile.name}
                  />
                </div>
                <div className="pt-2 sm:pt-8">
                  <div
                    className="text-xs font-semibold"
                    style={{ color: identity.portfolioAccent }}
                  >
                    {profile.targetRole}
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">{profile.name}</h2>
                  <p className="text-sm text-slate-600 mt-1">{identity.portfolioBio}</p>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900 mb-4">Featured Work</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {publishedProjects.map((proj) => (
                    <div key={proj.id} className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="h-36 bg-slate-100">
                        <ResilientImage
                          src={proj.imageUrl}
                          alt={proj.title}
                          className="w-full h-full object-cover"
                          fallbackLabel={proj.title}
                        />
                      </div>
                      <div className="p-4">
                        <div className="text-sm font-semibold text-slate-900">{proj.title}</div>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                          {proj.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. GitHub Analyzer */}
      {subTab === 'github' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <form onSubmit={handleAnalyzeGithub} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                GitHub Username
              </label>
              <input
                type="text"
                value={profile.githubUsername}
                onChange={(e) =>
                  onUpdateProfile({ ...profile, githubUsername: e.target.value })
                }
                placeholder="octocat"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              disabled={loadingGithub}
              className="px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loadingGithub ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {loadingGithub ? 'Auditing GitHub...' : 'Analyze GitHub Profile'}
            </button>
          </form>

          {identity.githubAnalysis ? (
            <div className="pt-5 border-t border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="font-semibold text-slate-900">
                  @{identity.githubAnalysis.username}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {identity.githubAnalysis.publicRepos} public repos
                </span>
                <span aria-hidden="true">·</span>
                <span>Languages: {identity.githubAnalysis.topLanguages.join(', ')}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-semibold text-emerald-700 mb-2">
                    Observed Strengths
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc list-inside">
                    {identity.githubAnalysis.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-amber-700 mb-2">
                    Actionable Recommendations
                  </h3>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc list-inside">
                    {identity.githubAnalysis.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
              Enter a public GitHub username and run the audit to inspect repositories, language footprint, and recruiter presentation gaps.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
