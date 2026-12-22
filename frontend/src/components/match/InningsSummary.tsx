import { SparklesIcon, TrophyIcon } from '@/components/ui/Icons';
import { EmptyState } from '@/components/ui/StateBanner';
import type { LiveMatchStats } from '@/lib/matchStats';
import type { Match } from '@/types/match';

interface InningsSummaryProps {
  match: Match;
  stats: LiveMatchStats;
  onSelectPlayer?: (name: string) => void;
}

export function InningsSummary({ match, stats, onSelectPlayer }: InningsSummaryProps) {
  const hasBalls = stats.activeInningsBalls.length > 0;

  return (
    <section aria-labelledby="innings-summary-heading" className="kb-card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#182339] pb-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-300">
            <TrophyIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 id="innings-summary-heading" className="text-base font-bold text-white">
              Innings Summary
            </h2>
            <p className="text-xs text-slate-400">
              Cycle {match.cycle} · Innings {match.currentInnings} ({match.battingTeam} vs{' '}
              {match.bowlingTeam}) · Computed from persisted ball records
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md border border-sky-500/25 bg-sky-500/10 px-2.5 py-1 font-semibold text-sky-200">
            4s: {stats.boundaries.fours}
          </span>
          <span className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-200">
            6s: {stats.boundaries.sixes}
          </span>
          <span className="rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 font-semibold text-amber-200">
            Extras: {stats.extras.total}
          </span>
        </div>
      </div>

      {!hasBalls ? (
        <EmptyState
          title="No innings statistics yet"
          description="Top batters, bowling figures, boundaries, extras, and fall of wickets appear once deliveries are recorded."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Top 3 Batters */}
          <div className="kb-inset p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
              Top 3 Batters
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#182339] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-1.5 pr-2">Batter</th>
                    <th className="px-2 py-1.5 text-right">R</th>
                    <th className="px-2 py-1.5 text-right">B</th>
                    <th className="px-2 py-1.5 text-right">4s/6s</th>
                    <th className="py-1.5 pl-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#131c2e]">
                  {stats.topBatters.map((batter) => (
                    <tr key={batter.name} className="text-slate-200">
                      <td className="py-2 pr-2 font-medium text-white">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(batter.name)}
                            className="text-left underline decoration-slate-600 decoration-dotted underline-offset-4 transition hover:text-emerald-300 hover:decoration-emerald-400"
                          >
                            {batter.name}
                          </button>
                        ) : (
                          batter.name
                        )}
                        {!batter.dismissed && (
                          <span className="ml-1 text-emerald-400" title="Not out">
                            *
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums font-bold text-white">
                        {batter.runs}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums text-xs text-slate-400">
                        {batter.ballsFaced}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums text-xs text-slate-400">
                        {batter.fours}/{batter.sixes}
                      </td>
                      <td className="py-2 pl-2 text-right tabular-nums text-xs text-emerald-300">
                        {batter.strikeRate}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top 3 Bowlers */}
          <div className="kb-inset p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
              Top 3 Bowlers
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#182339] text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-1.5 pr-2">Bowler</th>
                    <th className="px-2 py-1.5 text-right">O</th>
                    <th className="px-2 py-1.5 text-right">R</th>
                    <th className="px-2 py-1.5 text-right">W</th>
                    <th className="py-1.5 pl-2 text-right">ECON</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#131c2e]">
                  {stats.topBowlers.map((bowler) => (
                    <tr key={bowler.name} className="text-slate-200">
                      <td className="py-2 pr-2 font-medium text-white">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(bowler.name)}
                            className="text-left underline decoration-slate-600 decoration-dotted underline-offset-4 transition hover:text-emerald-300 hover:decoration-emerald-400"
                          >
                            {bowler.name}
                          </button>
                        ) : (
                          bowler.name
                        )}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums text-xs text-slate-300">
                        {bowler.overs}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums text-xs text-slate-300">
                        {bowler.runsConceded}
                      </td>
                      <td className="px-2 py-2 text-right tabular-nums font-bold text-rose-300">
                        {bowler.wickets}
                      </td>
                      <td className="py-2 pl-2 text-right tabular-nums text-xs text-emerald-300">
                        {bowler.economy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Extras Breakdown */}
          <div className="kb-inset p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
              Extras Breakdown
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {[
                { label: 'Total', value: stats.extras.total, accent: true },
                { label: 'WD', value: stats.extras.wide },
                { label: 'NB', value: stats.extras.noBall },
                { label: 'B', value: stats.extras.bye },
                { label: 'LB', value: stats.extras.legBye },
                { label: 'P', value: stats.extras.penalty },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`rounded-lg border px-2 py-2 text-center ${
                    item.accent
                      ? 'border-amber-500/30 bg-amber-500/10'
                      : 'border-[#1d2a42] bg-[#0c1220]'
                  }`}
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {item.label}
                  </p>
                  <p
                    className={`mt-0.5 tabular-nums text-base font-bold ${
                      item.accent ? 'text-amber-200' : 'text-white'
                    }`}
                  >
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Fall of Wickets */}
          <div className="kb-inset p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
              Fall of Wickets
            </h3>
            {stats.fallOfWickets.length === 0 ? (
              <p className="text-xs text-slate-400">No wickets have fallen in this innings yet.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {stats.fallOfWickets.map((fow) => (
                  <li
                    key={`${fow.wicketNumber}-${fow.overLabel}`}
                    className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-mono font-bold text-rose-200">
                      {fow.scoreAtFall}/{fow.wicketNumber}
                    </span>{' '}
                    <span className="text-slate-200">{fow.playerOut}</span>{' '}
                    <span className="font-mono text-[11px] text-slate-400">
                      ({fow.overLabel} ov)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Honest AI Highlights Availability Notice */}
      <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#1d2a42] bg-[#080d18] px-3.5 py-2.5 text-xs text-slate-400">
        <SparklesIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400/70" />
        <p>
          Automated 3-highlight AI innings summaries require a dedicated backend summary
          endpoint (not currently exposed). Use <strong className="text-slate-200">Ask AI</strong>{' '}
          for grounded questions about this innings.
        </p>
      </div>
    </section>
  );
}
