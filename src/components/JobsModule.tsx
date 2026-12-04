import React, { useState } from 'react';
import { Bookmark, CheckCircle2, Copy, Loader2, Send, Sparkles } from 'lucide-react';
import {
  InterviewTurn,
  JdMatchResult,
  JobListing,
  ResumeExperience,
  StudentProfile,
} from '../types/careeros';
import { apiRequest } from '../utils/api';

interface JobsModuleProps {
  profile: StudentProfile;
  experiences: ResumeExperience[];
  projects: { title: string; description: string; techStack: string[] }[];
  jobs: JobListing[];
  onToggleJobFlag: (id: string, field: 'applied' | 'saved') => void;
}

export const JobsModule: React.FC<JobsModuleProps> = ({
  profile,
  experiences,
  projects,
  jobs,
  onToggleJobFlag,
}) => {
  const [subTab, setSubTab] = useState<'roles' | 'matcher' | 'interview'>('roles');

  // JD Matcher state
  const [jdText, setJdText] = useState(jobs[0]?.description ?? '');
  const [matchResult, setMatchResult] = useState<JdMatchResult | null>(null);
  const [matching, setMatching] = useState(false);
  const [copiedBullet, setCopiedBullet] = useState<number | null>(null);

  // Mock Interview state
  const [selectedJobId, setSelectedJobId] = useState(jobs[0]?.id ?? '');
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [candidateAnswer, setCandidateAnswer] = useState('');
  const [interviewLoading, setInterviewLoading] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const studentSkillNames = profile.skills.map((s) => s.name.toLowerCase());

  const computeOverlap = (required: string[]) => {
    const matched = required.filter((req) =>
      studentSkillNames.some(
        (s) => s.includes(req.toLowerCase()) || req.toLowerCase().includes(s)
      )
    );
    const missing = required.filter((req) => !matched.includes(req));
    const pct = required.length ? Math.round((matched.length / required.length) * 100) : 0;
    return { matched, missing, pct };
  };

  const handleRunMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jdText.trim()) return;
    setMatching(true);
    setError(null);
    try {
      const data = await apiRequest<JdMatchResult>('/api/jobs/match', {
        method: 'POST',
        body: JSON.stringify({
          profile,
          projects,
          experiences,
          jobDescription: jdText,
        }),
      });
      setMatchResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run job description match.');
    } finally {
      setMatching(false);
    }
  };

  const selectedJob = jobs.find((j) => j.id === selectedJobId) ?? jobs[0];

  const handleStartInterview = async () => {
    if (!selectedJob) return;
    setInterviewLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ nextQuestion: string }>('/api/jobs/interview', {
        method: 'POST',
        body: JSON.stringify({
          profile,
          roleTitle: selectedJob.title,
          company: selectedJob.company,
          history: [],
          candidateAnswer: '',
        }),
      });
      setTurns([
        {
          id: `turn-${Date.now()}`,
          role: 'interviewer',
          content: data.nextQuestion,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start mock interview.');
    } finally {
      setInterviewLoading(false);
    }
  };

  const handleSendAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateAnswer.trim() || !selectedJob) return;

    const answerText = candidateAnswer.trim();
    const candidateTurn: InterviewTurn = {
      id: `turn-c-${Date.now()}`,
      role: 'candidate',
      content: answerText,
    };
    const nextHistory = [...turns, candidateTurn];
    setTurns(nextHistory);
    setCandidateAnswer('');
    setInterviewLoading(true);
    setError(null);

    try {
      const data = await apiRequest<{
        feedback?: InterviewTurn['feedback'];
        nextQuestion: string;
      }>('/api/jobs/interview', {
        method: 'POST',
        body: JSON.stringify({
          profile,
          roleTitle: selectedJob.title,
          company: selectedJob.company,
          history: nextHistory.map((t) => ({ role: t.role, content: t.content })),
          candidateAnswer: answerText,
        }),
      });

      setTurns((prev) => {
        const updated = [...prev];
        if (data.feedback && updated.length > 0) {
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            feedback: data.feedback,
          };
        }
        updated.push({
          id: `turn-i-${Date.now()}`,
          role: 'interviewer',
          content: data.nextQuestion,
        });
        return updated;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate interview response.');
    } finally {
      setInterviewLoading(false);
    }
  };

  const handleCopyBullet = (idx: number, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedBullet(idx);
    setTimeout(() => setCopiedBullet(null), 1500);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          07. Internships & Jobs — Matching & Interview Prep
        </h1>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Compare your live skill profile against open internships, tailor your resume to any job description, and practice technical interviews with structured rubric feedback.
        </p>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
        {(
          [
            { id: 'roles', label: 'Matched Internships & Jobs' },
            { id: 'matcher', label: 'Resume-to-JD Matcher' },
            { id: 'interview', label: 'AI Mock Interview' },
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

      {/* 1. Matched Internships & Jobs */}
      {subTab === 'roles' && (
        <div className="space-y-4">
          {jobs.map((job) => {
            const overlap = computeOverlap(job.requiredSkills);
            return (
              <div
                key={job.id}
                className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
              >
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-800">{job.company}</span>
                    <span aria-hidden="true">·</span>
                    <span>{job.location}</span>
                    <span aria-hidden="true">·</span>
                    <span>{job.type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{job.compensation}</span>
                  </div>

                  <h2 className="text-lg font-semibold text-slate-900">{job.title}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{job.description}</p>

                  <div className="pt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs">
                    <div>
                      <span className="font-medium text-emerald-700">Matched: </span>
                      <span className="text-slate-700">
                        {overlap.matched.length ? overlap.matched.join(' · ') : 'None yet'}
                      </span>
                    </div>
                    {overlap.missing.length > 0 && (
                      <div>
                        <span className="font-medium text-amber-700">Gap: </span>
                        <span className="text-slate-600">{overlap.missing.join(' · ')}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-3 shrink-0">
                  <div className="text-left lg:text-right">
                    <div className="text-lg font-semibold font-mono tabular-nums text-blue-700">
                      {overlap.pct}% Skill Match
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      Posted {job.postedDate}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setJdText(job.description);
                        setSubTab('matcher');
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Tailor Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleJobFlag(job.id, 'saved')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                        job.saved
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      {job.saved ? 'Saved' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleJobFlag(job.id, 'applied')}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                        job.applied
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {job.applied ? 'Applied' : 'Mark Applied'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 2. Resume-to-JD Matcher */}
      {subTab === 'matcher' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleRunMatch}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Paste Target Job Description
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Compares against your live CareerOS skills, experiences, and published projects
              </p>
            </div>
            <textarea
              rows={10}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full internship or new-grad job description here..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              disabled={matching || !jdText.trim()}
              className="px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center gap-2 cursor-pointer"
            >
              {matching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {matching ? 'Comparing Resume & JD...' : 'Analyze Resume Match'}
            </button>
          </form>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6">
            {!matchResult ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 text-slate-500 text-sm">
                Run an analysis to see keyword alignment, missing requirements, and tailored resume bullets.
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div>
                    <div className="text-xs text-slate-500">ATS & Skill Alignment</div>
                    <div className="text-2xl font-semibold font-mono tabular-nums text-blue-700">
                      {matchResult.matchScore}% Match
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="font-semibold text-emerald-700 mb-1">Matched Keywords</div>
                    <p className="text-slate-700 leading-relaxed">
                      {matchResult.matchedSkills.join(' · ') || 'None'}
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-amber-700 mb-1">Missing Keywords</div>
                    <p className="text-slate-700 leading-relaxed">
                      {matchResult.missingSkills.join(' · ') || 'None'}
                    </p>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200">
                  <div className="text-xs font-semibold text-slate-900 mb-2">
                    Tailored Resume Bullets
                  </div>
                  <div className="space-y-2.5">
                    {matchResult.tailoredBullets.map((bullet, idx) => (
                      <div
                        key={idx}
                        className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-start justify-between gap-3 text-xs text-slate-800"
                      >
                        <span className="leading-relaxed">{bullet}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyBullet(idx, bullet)}
                          className="text-slate-500 hover:text-slate-900 shrink-0 cursor-pointer"
                          aria-label="Copy bullet"
                        >
                          {copiedBullet === idx ? 'Copied' : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">Action plan: </span>
                  {matchResult.actionPlan}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. AI Mock Interviewer */}
      {subTab === 'interview' && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="flex-1 max-w-md">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Select Target Role for Mock Interview
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(e.target.value);
                  setTurns([]);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title} — {j.company}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={interviewLoading}
              onClick={handleStartInterview}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {interviewLoading && turns.length === 0 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {turns.length > 0 ? 'Restart Interview' : 'Start Mock Interview'}
            </button>
          </div>

          {turns.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Click "Start Mock Interview" to receive your opening technical or behavioral question tailored to {selectedJob?.company}.
            </div>
          ) : (
            <div className="space-y-4">
              {turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`p-4 rounded-lg border ${
                    turn.role === 'interviewer'
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-white border-blue-200'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-500 mb-1">
                    {turn.role === 'interviewer' ? 'Interviewer' : profile.name}
                  </div>
                  <p className="text-sm text-slate-900 leading-relaxed">{turn.content}</p>

                  {turn.feedback && (
                    <div className="mt-3 pt-3 border-t border-slate-200 text-xs space-y-1.5">
                      <div className="flex items-center gap-4 font-mono tabular-nums font-medium text-slate-800">
                        <span>Clarity: {turn.feedback.clarityScore}/10</span>
                        <span>Technical Depth: {turn.feedback.technicalDepth}/10</span>
                      </div>
                      <p className="text-emerald-700">
                        <span className="font-medium">Strength:</span> {turn.feedback.strengths}
                      </p>
                      <p className="text-amber-700">
                        <span className="font-medium">Next step:</span> {turn.feedback.improvement}
                      </p>
                    </div>
                  )}
                </div>
              ))}

              <form onSubmit={handleSendAnswer} className="pt-2 flex flex-col sm:flex-row gap-3">
                <textarea
                  rows={3}
                  value={candidateAnswer}
                  onChange={(e) => setCandidateAnswer(e.target.value)}
                  placeholder="Type your STAR-method or technical architecture answer..."
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={interviewLoading || !candidateAnswer.trim()}
                  className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md inline-flex items-center justify-center gap-1.5 self-end sm:self-stretch whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {interviewLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  Submit Answer
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
