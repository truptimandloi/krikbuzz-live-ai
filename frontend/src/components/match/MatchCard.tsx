import Link from 'next/link';
import { ArrowRightIcon, MapPinIcon } from '@/components/ui/Icons';
import { MatchStatusBadge } from '@/components/ui/StatusBadge';
import { TeamCrest } from '@/components/ui/TeamCrest';
import { computeRunRate, formatOversDisplay } from '@/lib/cricket';
import type { Match } from '@/types/match';

export function MatchCard({
  match,
  featured = false,
}: {
  match: Match;
  featured?: boolean;
}) {
  const runRate = computeRunRate(match.totalRuns, match.overs);
  const oversDisplay = formatOversDisplay(match.overs);
  const isTeamABatting =
    match.battingTeam.toUpperCase() === match.teamA.shortCode.toUpperCase();
  const isTeamBBatting =
    match.battingTeam.toUpperCase() === match.teamB.shortCode.toUpperCase();

  return (
    <article
      className={`kb-card group relative overflow-hidden transition duration-200 hover:border-emerald-500/45 ${
        featured
          ? 'border-[#1f3738] bg-gradient-to-br from-[#0e192d] via-[#0c1220] to-[#091c18]'
          : 'hover:bg-[#0f1729]'
      }`}
    >
      {featured && (
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-gradient-to-r from-emerald-500/80 via-emerald-300/60 to-transparent"
        />
      )}

      <div className="p-5 sm:p-6">
        {/* Top Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MatchStatusBadge status={match.status} />
            {featured && (
              <span className="rounded-md border border-[#243955] bg-[#101a2e] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                Featured
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Innings {match.currentInnings}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>Cycle {match.cycle}</span>
          </div>
        </div>

        {/* Teams & Scoreboard */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          {/* Team A */}
          <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-start sm:gap-2.5">
            <div className="flex items-center gap-3">
              <TeamCrest shortCode={match.teamA.shortCode} size={featured ? 'lg' : 'md'} />
              <div>
                <p className="text-base font-bold tracking-tight text-white sm:text-lg">
                  {match.teamA.name}
                </p>
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                  <span className="font-mono text-slate-300">{match.teamA.shortCode}</span>
                  {isTeamABatting && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                      Batting
                    </span>
                  )}
                </p>
              </div>
            </div>

            {isTeamABatting ? (
              <div className="text-right sm:text-left">
                <p
                  className={`tabular-nums font-extrabold tracking-tight text-white ${
                    featured ? 'text-3xl sm:text-4xl' : 'text-2xl'
                  }`}
                >
                  {match.totalRuns}
                  <span className="text-slate-500">/</span>
                  {match.wickets}
                </p>
                <p className="mt-0.5 tabular-nums text-xs font-medium text-slate-400">
                  {oversDisplay} overs{runRate ? ` · CRR ${runRate}` : ''}
                </p>
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-500">
                {match.currentInnings === 1 ? 'Yet to bat' : 'Bowling'}
              </p>
            )}
          </div>

          {/* Center Divider */}
          <div className="hidden flex-col items-center justify-center px-3 sm:flex">
            <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-600">
              vs
            </span>
          </div>

          {/* Team B */}
          <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-2.5 sm:text-right">
            <div className="flex items-center gap-3 sm:flex-row-reverse">
              <TeamCrest shortCode={match.teamB.shortCode} size={featured ? 'lg' : 'md'} />
              <div>
                <p className="text-base font-bold tracking-tight text-white sm:text-lg">
                  {match.teamB.name}
                </p>
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-400 sm:justify-end">
                  {isTeamBBatting && (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                      Batting
                    </span>
                  )}
                  <span className="font-mono text-slate-300">{match.teamB.shortCode}</span>
                </p>
              </div>
            </div>

            {isTeamBBatting ? (
              <div className="text-right">
                <p
                  className={`tabular-nums font-extrabold tracking-tight text-white ${
                    featured ? 'text-3xl sm:text-4xl' : 'text-2xl'
                  }`}
                >
                  {match.totalRuns}
                  <span className="text-slate-500">/</span>
                  {match.wickets}
                </p>
                <p className="mt-0.5 tabular-nums text-xs font-medium text-slate-400">
                  {oversDisplay} overs{runRate ? ` · CRR ${runRate}` : ''}
                </p>
              </div>
            ) : (
              <p className="text-xs font-medium text-slate-500">
                {match.currentInnings === 1 ? 'Bowling' : 'Set target'}
              </p>
            )}
          </div>
        </div>

        {/* Footer Info & CTA */}
        <div className="mt-6 flex flex-col gap-3 border-t border-[#182339] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <MapPinIcon className="h-3.5 w-3.5 text-slate-500" />
              {match.venue}
            </span>
            {match.target !== null && (
              <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-200">
                Target {match.target}
              </span>
            )}
          </div>

          <Link
            href={`/match/${encodeURIComponent(match.matchId)}`}
            className="kb-btn-primary w-full px-4 py-2.5 text-sm sm:w-auto"
          >
            {match.status === 'live' ? 'Watch Live' : 'Open Match Centre'}
            <ArrowRightIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
