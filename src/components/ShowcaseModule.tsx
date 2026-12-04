import React, { useState } from 'react';
import { ExternalLink, Loader2, Plus, Sparkles, Wand2 } from 'lucide-react';
import { ProjectItem, SkillGapItem, StudentProfile } from '../types/careeros';
import { apiRequest } from '../utils/api';
import { ResilientImage } from './ResilientImage';

interface ShowcaseModuleProps {
  profile: StudentProfile;
  skillGaps: SkillGapItem[];
  projects: ProjectItem[];
  onAddProject: (project: ProjectItem) => void;
  onUpdateProject: (project: ProjectItem) => void;
  onOpenInVisualStudio: (imageUrl: string, label: string, projectId?: string) => void;
}

export const ShowcaseModule: React.FC<ShowcaseModuleProps> = ({
  profile,
  skillGaps,
  projects,
  onAddProject,
  onUpdateProject,
  onOpenInVisualStudio,
}) => {
  const [focusTopic, setFocusTopic] = useState('');
  const [generatingIdea, setGeneratingIdea] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [showUploadForm, setShowUploadForm] = useState(false);
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [techStackInput, setTechStackInput] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('/src/assets/images/project_showcase_dashboard_1796364254468.jpg');

  const handleGenerateIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingIdea(true);
    setError(null);
    try {
      const idea = await apiRequest<{
        title: string;
        tagline: string;
        description: string;
        techStack: string[];
        architecturePlan: string[];
      }>('/api/projects/idea', {
        method: 'POST',
        body: JSON.stringify({ profile, skillGaps, focusTopic }),
      });

      const newProj: ProjectItem = {
        id: `proj-${Date.now()}`,
        title: idea.title,
        tagline: idea.tagline,
        description: idea.description,
        techStack: idea.techStack,
        architecturePlan: idea.architecturePlan,
        githubUrl: `https://github.com/${profile.githubUsername || 'student'}/${idea.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}`,
        liveUrl: '',
        imageUrl: '/src/assets/images/project_showcase_dashboard_1796364254468.jpg',
        publishedToPortfolio: false,
      };
      onAddProject(newProj);
      setFocusTopic('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate project blueprint.');
    } finally {
      setGeneratingIdea(false);
    }
  };

  const handleCreateManualProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    const newProj: ProjectItem = {
      id: `proj-${Date.now()}`,
      title: title.trim(),
      tagline: tagline.trim() || 'Student engineering build',
      description: description.trim(),
      techStack: techStackInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      architecturePlan: ['Core implementation & validation', 'Deployed demo & README documentation'],
      githubUrl: githubUrl.trim() || `https://github.com/${profile.githubUsername || 'student'}`,
      liveUrl: liveUrl.trim(),
      imageUrl: imageUrl.trim() || '/src/assets/images/project_showcase_dashboard_1796364254468.jpg',
      publishedToPortfolio: true,
    };
    onAddProject(newProj);
    setTitle('');
    setTagline('');
    setDescription('');
    setTechStackInput('');
    setGithubUrl('');
    setLiveUrl('');
    setShowUploadForm(false);
  };

  const handleGetFeedback = async (project: ProjectItem) => {
    setReviewingId(project.id);
    setError(null);
    try {
      const feedback = await apiRequest<NonNullable<ProjectItem['aiFeedback']>>(
        '/api/projects/feedback',
        {
          method: 'POST',
          body: JSON.stringify({ project, targetRole: profile.targetRole }),
        }
      );
      onUpdateProject({ ...project, aiFeedback: feedback });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review project.');
    } finally {
      setReviewingId(null);
    }
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            04. Build & Showcase — Project Studio
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Generate career-aligned project blueprints, upload builds, receive engineering feedback, and polish showcase visuals with Live Voice & Nano Banana.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUploadForm((prev) => !prev)}
          className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {showUploadForm ? 'Close Upload Form' : 'Upload Project'}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* AI Project Blueprint Generator */}
      <form
        onSubmit={handleGenerateIdea}
        className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col sm:flex-row items-stretch sm:items-end gap-4"
      >
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Generate Tailored Project Idea (Target: {profile.targetRole})
          </label>
          <input
            type="text"
            placeholder="Optional theme or domain (e.g. Healthcare triage, Real-time code review, Campus transit)..."
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
          />
        </div>
        <button
          type="submit"
          disabled={generatingIdea}
          className="px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {generatingIdea ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          {generatingIdea ? 'Generating Plan...' : 'Generate Project Blueprint'}
        </button>
      </form>

      {/* Manual Upload Form */}
      {showUploadForm && (
        <form
          onSubmit={handleCreateManualProject}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">Upload Project to Showcase</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Project Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tech Stack (comma separated)
              </label>
              <input
                type="text"
                placeholder="TypeScript, React, Express, PostgreSQL"
                value={techStackInput}
                onChange={(e) => setTechStackInput(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GitHub Repo URL</label>
              <input
                type="url"
                placeholder="https://github.com/..."
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-slate-700">Showcase Screenshot:</label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageFileUpload}
                className="text-xs text-slate-600"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              Save Project
            </button>
          </div>
        </form>
      )}

      {/* Project Showcase Grid */}
      <div className="space-y-6">
        {projects.map((project) => (
          <article
            key={project.id}
            className="bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
          >
            <div className="lg:col-span-5 bg-slate-100 relative min-h-[220px]">
              <ResilientImage
                src={project.imageUrl}
                alt={project.title}
                className="w-full h-full object-cover"
                fallbackLabel={project.title}
              />
              <button
                type="button"
                onClick={() =>
                  onOpenInVisualStudio(project.imageUrl, `${project.title} Mockup`, project.id)
                }
                className="absolute bottom-3 left-3 px-3 py-1.5 text-xs font-medium text-white bg-slate-900/90 hover:bg-slate-900 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Point & Edit Visual
              </button>
            </div>

            <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{project.techStack.join(' · ')}</span>
                  <span className={project.publishedToPortfolio ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                    {project.publishedToPortfolio ? 'Published to Portfolio' : 'Draft Blueprint'}
                  </span>
                </div>

                <h2 className="text-xl font-semibold text-slate-900 mt-1.5">{project.title}</h2>
                <p className="text-xs font-medium text-slate-500 mt-0.5">{project.tagline}</p>
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">{project.description}</p>

                {project.architecturePlan.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <div className="text-xs font-medium text-slate-700 mb-2">Architecture Plan</div>
                    <ol className="space-y-1 text-xs text-slate-600 list-decimal list-inside">
                      {project.architecturePlan.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {project.aiFeedback && (
                  <div className="mt-4 pt-4 border-t border-slate-200 space-y-2 text-xs">
                    <div className="font-semibold text-slate-900">
                      AI Engineering Review — {project.aiFeedback.recruiterImpact}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <div className="font-medium text-emerald-700 mb-1">Strengths</div>
                        <ul className="space-y-1 text-slate-600 list-disc list-inside">
                          {project.aiFeedback.strengths.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <div className="font-medium text-amber-700 mb-1">Next Improvements</div>
                        <ul className="space-y-1 text-slate-600 list-disc list-inside">
                          {project.aiFeedback.improvements.map((imp, idx) => (
                            <li key={idx}>{imp}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 text-xs">
                  {project.githubUrl && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-700 hover:text-blue-800 font-medium inline-flex items-center gap-1"
                    >
                      GitHub Repo <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-slate-700 hover:text-slate-900 font-medium inline-flex items-center gap-1"
                    >
                      Live Demo <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={reviewingId === project.id}
                    onClick={() => handleGetFeedback(project)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {reviewingId === project.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                    )}
                    {reviewingId === project.id ? 'Reviewing...' : 'AI Critique'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject({
                        ...project,
                        publishedToPortfolio: !project.publishedToPortfolio,
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      project.publishedToPortfolio
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {project.publishedToPortfolio ? 'In Portfolio' : 'Publish to Portfolio'}
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
