import { MapPinIcon } from '@/components/ui/Icons';
import { ConnectionBadge, MatchStatusBadge } from '@/components/ui/StatusBadge';
import { TeamCrest } from '@/components/ui/TeamCrest';
import {
  computeRunRate,
  formatOversDisplay,
  getDeliveryBadge,
  getTeamDisplayName,
} from '@/lib/cricket';
import type { LiveMatchStats } from '@/lib/matchStats';
import type { Match } from '@/types/match';
import type { ConnectionStatus } from '@/types/socket';

interface LiveScoreboardProps {
  match: Match;
  stats: LiveMatchStats;
  connectionStatus: ConnectionStatus;
  lastSeq: number;
  replayedCount?: number;
  latencyMs?: number | null;
  onSelectPlayer?: (name: string) => void;
}

const STRIP_TONE_CLASSES = {
  wicket: 'border-rose-500/50 bg-rose-500/20 text-rose-200',
  six: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
  four: 'border-sky-400/50 bg-sky-500/20 text-sky-200',
  extra: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
  runs: 'border-[#2c3d5e] bg-[#141f35] text-slate-100',
  dot: 'border-[#1f2b44] bg-[#0a101d] text-slate-400',
} as const;

export function LiveScoreboard({
  match,
  stats,
  connectionStatus,
  lastSeq,
  replayedCount = 0,
  latencyMs = null,
  onSelectPlayer,
}: LiveScoreboardProps) {
  const battingTeamName = getTeamDisplayName(match, match.battingTeam);
  const bowlingTeamName = getTeamDisplayName(match, match.bowlingTeam);
  const runRate = computeRunRate(match.totalRuns, match.overs);
  const oversDisplay = formatOversDisplay(match.overs);

  const showReconnectBanner =
    connectionStatus === 'reconnecting' ||
    connectionStatus === 'syncing' ||
    connectionStatus === 'caught_up' ||
    connectionStatus === 'disconnected';

  return (
    <section
      aria-label="Live scoreboard"
      className="kb-card overflow-hidden border-[#1f3738] bg-gradient-to-br from-[#0e192d] via-[#0c1220] to-[#091a16]"
    >
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-emerald-500/80 via-emerald-300/50 to-transparent"
      />

      {/* Reconnect / Sync Status Strip (shown visibly during recovery and right after catch-up) */}
      {showReconnectBanner && (
        <div
          role="status"
          aria-live="polite"
          className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2 text-xs font-medium ${
            connectionStatus === 'caught_up'
              ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200'
              : connectionStatus === 'syncing'
                ? 'border-sky-500/25 bg-sky-500/10 text-sky-200'
                : 'border-amber-500/25 bg-amber-500/10 text-amber-200'
          }`}
        >
          <span>
            {connectionStatus === 'reconnecting' &&
              `Connection interrupted — reconnecting from seq #${lastSeq}...`}
            {connectionStatus === 'syncing' &&
              `Syncing missed deliveries since seq #${lastSeq}...`}
            {connectionStatus === 'caught_up' &&
              `Back to live${replayedCount > 0 ? ` — synced ${replayedCount} missed deliver${replayedCount === 1 ? 'y' : 'ies'}` : ''}.`}
            {connectionStatus === 'disconnected' &&
              `Connection lost. Last received delivery: seq #${lastSeq}.`}
          </span>
          <span className="font-mono text-[11px] opacity-85">Last seq #{lastSeq}</span>
        </div>
      )}

      <div className="p-5 sm:p-6">
        {/* Status & Stream Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#182339] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <MatchStatusBadge status={match.status} />
            <span className="rounded-md border border-[#22304c] bg-[#0a101d] px-2 py-0.5 text-[11px] font-medium text-slate-300">
              Innings {match.currentInnings}
            </span>
            <span className="rounded-md border border-[#22304c] bg-[#0a101d] px-2 py-0.5 text-[11px] font-medium text-slate-300">
              Cycle {match.cycle}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ConnectionBadge status={connectionStatus} />
            {latencyMs !== null && (
              <span
                title="Measured backend HTTP health round-trip time"
                className="rounded-md border border-[#1d2840] bg-[#080d18] px-2 py-1 font-mono text-[11px] text-emerald-300/90"
              >
                {latencyMs} ms
              </span>
            )}
            <span
              title="Latest persisted delivery sequence number"
              className="rounded-md border border-[#1d2840] bg-[#080d18] px-2 py-1 font-mono text-[11px] text-slate-400"
            >
              seq #{lastSeq}
            </span>
          </div>
        </div>

        {/* Main Score Row */}
        <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
              <span className="font-semibold text-slate-200">{match.teamA.name}</span>
              <span className="font-mono text-slate-500">({match.teamA.shortCode})</span>
              <span className="text-slate-600">vs</span>
              <span className="font-semibold text-slate-200">{match.teamB.name}</span>
              <span className="font-mono text-slate-500">({match.teamB.shortCode})</span>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <TeamCrest shortCode={match.battingTeam} size="lg" />
              <div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                  <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                    {battingTeamName}
                  </h1>
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
                    Batting
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                  <p
                    aria-label={`Score ${match.totalRuns} for ${match.wickets} in ${oversDisplay} overs`}
                    className="tabular-nums text-4xl font-black leading-none tracking-tight text-white sm:text-5xl"
                  >
                    {match.totalRuns}
                    <span className="font-bold text-slate-500">/</span>
                    {match.wickets}
                  </p>
                  <span className="tabular-nums text-lg font-semibold text-slate-300">
                    {oversDisplay} ov
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-400">
              <span>
                Bowling:{' '}
                <span className="font-semibold text-slate-200">
                  {bowlingTeamName} ({match.bowlingTeam})
                </span>
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPinIcon className="h-3.5 w-3.5 text-slate-500" />
                {match.venue}
              </span>
            </div>
          </div>

          {/* Key Metric Tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:flex lg:flex-wrap lg:justify-end lg:gap-2.5">
            <div className="kb-inset min-w-[92px] px-3.5 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                CRR
              </p>
              <p className="mt-0.5 tabular-nums text-lg font-bold text-emerald-300">
                {runRate ?? '—'}
              </p>
            </div>

            <div className="kb-inset min-w-[92px] px-3.5 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Overs
              </p>
              <p className="mt-0.5 tabular-nums text-lg font-bold text-white">
                {oversDisplay}
              </p>
            </div>

            <div className="kb-inset min-w-[108px] px-3.5 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Partnership
              </p>
              <p className="mt-0.5 tabular-nums text-lg font-bold text-white">
                {stats.partnership.runs}
                <span className="ml-1 text-xs font-medium text-slate-400">
                  ({stats.partnership.legalBalls}b)
                </span>
              </p>
            </div>

            {stats.chase ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-300">
                  Target {stats.chase.target} · RRR
                </p>
                <p className="mt-0.5 tabular-nums text-lg font-bold text-amber-200">
                  {stats.chase.requiredRunRate ?? '—'}
                  <span className="ml-1.5 text-[11px] font-medium text-amber-300/90">
                    ({stats.chase.runsNeeded} off {stats.chase.ballsRemaining}b)
                  </span>
                </p>
              </div>
            ) : (
              <div className="kb-inset min-w-[96px] px-3.5 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Status
                </p>
                <p className="mt-0.5 text-base font-bold capitalize text-slate-100">
                  {match.status}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Batters / Current Bowler / Last 6 Deliveries Strip */}
        {stats.activeInningsBalls.length > 0 && (
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#182339] pt-4 md:grid-cols-12">
            {/* Active Batters */}
            <div className="kb-inset p-3.5 md:col-span-5">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Active Batters <span className="font-normal text-slate-500">(* last ball)</span>
              </p>
              {stats.activeBatters.length === 0 ? (
                <p className="text-xs text-slate-500">Waiting for batter data...</p>
              ) : (
                <ul className="space-y-1.5">
                  {stats.activeBatters.map((batter) => (
                    <li
                      key={batter.name}
                      className="flex items-center justify-between gap-2 text-xs sm:text-sm"
                    >
                      {onSelectPlayer ? (
                        <button
                          type="button"
                          onClick={() => onSelectPlayer(batter.name)}
                          className="truncate text-left font-medium text-white underline decoration-slate-600 decoration-dotted underline-offset-4 transition hover:text-emerald-300 hover:decoration-emerald-400"
                        >
                          {batter.name}
                          {batter.isOnLastBall && (
                            <span className="ml-1 text-emerald-400" title="Faced last delivery">
                              *
                            </span>
                          )}
                        </button>
                      ) : (
                        <span className="truncate font-medium text-white">
                          {batter.name}
                          {batter.isOnLastBall && (
                            <span className="ml-1 text-emerald-400" title="Faced last delivery">
                              *
                            </span>
                          )}
                        </span>
                      )}
                      <span className="shrink-0 tabular-nums text-slate-300">
                        <strong className="text-white">{batter.runs}</strong> ({batter.ballsFaced})
                        <span className="ml-2 text-[11px] text-slate-500">
                          SR {batter.strikeRate}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Current Bowler */}
            <div className="kb-inset p-3.5 md:col-span-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Current Bowler
              </p>
              {stats.currentBowler ? (
                <div className="space-y-1">
                  {onSelectPlayer ? (
                    <button
                      type="button"
                      onClick={() => onSelectPlayer(stats.currentBowler!.name)}
                      className="truncate text-left text-sm font-semibold text-white underline decoration-slate-600 decoration-dotted underline-offset-4 transition hover:text-emerald-300 hover:decoration-emerald-400"
                    >
                      {stats.currentBowler.name}
                    </button>
                  ) : (
                    <p className="truncate text-sm font-semibold text-white">
                      {stats.currentBowler.name}
                    </p>
                  )}
                  <p className="tabular-nums text-xs text-slate-300">
                    <strong className="text-rose-300">{stats.currentBowler.wickets}</strong>/
                    {stats.currentBowler.runsConceded} in {stats.currentBowler.overs} ov · Econ{' '}
                    <span className="text-emerald-300">{stats.currentBowler.economy}</span>
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Waiting for bowler...</p>
              )}
            </div>

            {/* Last 6 Deliveries Visual Strip */}
            <div className="kb-inset p-3.5 md:col-span-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Last 6 Deliveries
                </p>
                <span className="font-mono text-[10px] text-slate-500">
                  {stats.currentOverLegalBalls}/6 in over
                </span>
              </div>
              <ol
                aria-label="Last six deliveries"
                className="flex flex-wrap items-center gap-1.5"
              >
                {stats.lastSixBalls.map((ball) => {
                  const badge = getDeliveryBadge(ball);
                  return (
                    <li
                      key={ball.seq}
                      title={`${ball.over}.${ball.ball} (#${ball.seq}): ${badge.label} — ${ball.commentary}`}
                      className={`inline-flex h-8 min-w-[32px] items-center justify-center rounded-full border px-1.5 text-[11px] font-extrabold ${STRIP_TONE_CLASSES[badge.tone]}`}
                    >
                      {badge.shortLabel}
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
