import React, { useState } from 'react';
import { Bell, Bookmark, ExternalLink, Loader2, Sparkles } from 'lucide-react';
import { OpportunityItem, StudentProfile } from '../types/careeros';
import { apiRequest } from '../utils/api';
import { ResilientImage } from './ResilientImage';

interface OpportunitiesModuleProps {
  profile: StudentProfile;
  opportunities: OpportunityItem[];
  onSetOpportunities: (items: OpportunityItem[]) => void;
  onToggleOpportunityFlag: (id: string, field: 'saved' | 'reminderSet') => void;
}

export const OpportunitiesModule: React.FC<OpportunitiesModuleProps> = ({
  profile,
  opportunities,
  onSetOpportunities,
  onToggleOpportunityFlag,
}) => {
  const [filter, setFilter] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDiscoverOpportunities = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ opportunities: OpportunityItem[] }>(
        '/api/opportunities/recommend',
        {
          method: 'POST',
          body: JSON.stringify({ profile }),
        }
      );
      onSetOpportunities(data.opportunities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to discover opportunities.');
    } finally {
      setLoading(false);
    }
  };

  const filtered = opportunities.filter((item) => {
    const matchesCategory =
      filter === 'All'
        ? true
        : filter === 'Saved'
          ? item.saved
          : filter === 'Reminders'
            ? item.reminderSet
            : item.category === filter;
    const matchesSearch =
      !search.trim() ||
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.requiredSkills.some((s) => s.toLowerCase().includes(search.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const reminderCount = opportunities.filter((o) => o.reminderSet).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            05. Opportunities — Hackathons, Workshops & Events
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Curated competitions, hackathons, and fellowships ranked by overlap with your current skills and target role.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleDiscoverOpportunities}
          className="px-4 py-2.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
          {loading ? 'Matching Events...' : 'Refresh AI Recommendations'}
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Spotlight Banner */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 min-h-[180px] bg-slate-100">
          <ResilientImage
            src="/src/assets/images/hackathon_team_collab_1796364255355.jpg"
            alt="Students collaborating at an innovation hackathon"
            className="w-full h-full object-cover"
            fallbackLabel="Hackathon Collaboration"
          />
        </div>
        <div className="lg:col-span-7 p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              {reminderCount} active deadline reminders · Matched to {profile.skills.length} skills
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mt-1">
              Turn workshops and hackathons into verified resume proof
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Every competition you ship in feeds directly into Build & Showcase and strengthens your interview stories. Set deadline reminders below to stay ahead of registration cutoffs.
            </p>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <input
              type="search"
              placeholder="Filter by title or skill (e.g. React, System Design)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 w-fit">
        {['All', 'Hackathon', 'Competition', 'Workshop', 'Fellowship', 'Saved', 'Reminders'].map(
          (cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          )
        )}
      </div>

      {/* Opportunity Rows */}
      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No opportunities match your current filter. Try clearing the search or refreshing AI recommendations.
          </div>
        ) : (
          filtered.map((opp) => (
            <div
              key={opp.id}
              className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{opp.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{opp.organizer}</span>
                  <span aria-hidden="true">·</span>
                  <span>{opp.format}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-blue-700 font-medium">
                    {opp.matchScore}% match
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">{opp.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{opp.matchReason}</p>
                <div className="text-xs text-slate-500">
                  Skills: <span className="text-slate-700">{opp.requiredSkills.join(' · ')}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-3 shrink-0">
                <div className="text-left lg:text-right">
                  <div className="text-xs font-mono tabular-nums text-amber-700 font-medium">
                    Apply by {opp.deadline}
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                    Event {opp.eventDate}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleOpportunityFlag(opp.id, 'reminderSet')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      opp.reminderSet
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5" />
                    {opp.reminderSet ? 'Reminder On' : 'Remind Me'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleOpportunityFlag(opp.id, 'saved')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      opp.saved
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {opp.saved ? 'Saved' : 'Save'}
                  </button>

                  <a
                    href={opp.url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    Details <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
