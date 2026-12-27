import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bot, MessageSquare, RefreshCw, Target, X } from 'lucide-react';
import { useMatch } from '../context/MatchContext.jsx';
import ScoreboardCard from '../components/ScoreboardCard.jsx';
import BallPill from '../components/BallPill.jsx';
import Footer from '../components/Footer.jsx';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'commentary', label: 'Commentary' },
  { id: 'statistics', label: 'Statistics' },
];

export default function LiveMatchPage() {
  const {
    match,
    balls,
    loading,
    error,
    banner,
    dismissBanner,
    inningsSummary,
    dismissInningsSummary,
    refreshMatch,
  } = useMatch();
  const [activeTab, setActiveTab] = useState('overview');

  const inn = match?.activeInnings;
  const reversedBalls = useMemo(() => [...balls].reverse().slice(0, 50), [balls]);
  const latestBall = reversedBalls[0] || null;

  const chartData = useMemo(
    () =>
      (inn?.oversBreakdown || []).map((ov) => ({
        over: `${ov.overNumber}`,
        runs: ov.runs,
        wickets: ov.wickets,
      })),
    [inn?.oversBreakdown]
  );

  if (loading) {
    return <LoadingSpinner label="Connecting to live match centre..." />;
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 pt-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Link to="/matches" className="hover:text-white">
              Live Matches
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-medium text-gray-200">{match?.title || 'Match Centre'}</span>
          </div>
          <button type="button" onClick={refreshMatch} className="btn-ghost text-xs">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <ErrorBanner message={error} onRetry={refreshMatch} />

        {banner && (
          <div
            className="flex items-center justify-between gap-3 rounded-lg border border-cricket/40 bg-cricket-soft px-4 py-2.5 text-sm font-medium text-cricket-hover animate-fade-slide"
            role="status"
          >
            <span>{banner}</span>
            <button
              type="button"
              onClick={dismissBanner}
              className="rounded p-1 hover:bg-cricket/20"
              aria-label="Dismiss announcement"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Prominent Scoreboard */}
        <ScoreboardCard match={match} latestBall={latestBall} />

        {/* AI Innings Summary (3 highlights, shown after innings ends) */}
        {inningsSummary && Array.isArray(inningsSummary.highlights) && (
          <section
            className="panel border-cricket/30 p-4 sm:p-5 animate-fade-slide"
            aria-label="Innings summary highlights"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-white">
                  Innings {inningsSummary.inningsNumber} Summary — {inningsSummary.battingTeam}{' '}
                  ({inningsSummary.score} in {inningsSummary.overs} ov)
                </h2>
                <p className="text-[11px] text-gray-400">
                  Source: {inningsSummary.source === 'GEMINI' ? 'Gemini AI' : 'Match Database'}
                </p>
              </div>
              <button
                type="button"
                onClick={dismissInningsSummary}
                className="rounded p-1 text-gray-400 hover:bg-surface-elevated hover:text-white"
                aria-label="Dismiss innings summary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-gray-200">
              {inningsSummary.highlights.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <Link to="/predictions" className="btn-primary justify-center">
            <Target className="h-4 w-4" aria-hidden="true" />
            Predict Next Over
          </Link>
          <Link to="/ask-ai" className="btn-secondary justify-center">
            <Bot className="h-4 w-4" aria-hidden="true" />
            Ask AI Assistant
          </Link>
          <Link to="/chat" className="btn-secondary justify-center">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Join Fan Zone
          </Link>
        </div>

        {/* Tabbed Match Content */}
        <section className="panel overflow-hidden">
          <div
            className="flex overflow-x-auto border-b border-line px-2 sm:px-4"
            role="tablist"
            aria-label="Match details"
          >
            {TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                    selected
                      ? 'border-cricket text-white'
                      : 'border-transparent text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-6">
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid gap-5 lg:grid-cols-12">
                  {/* Current batsmen */}
                  <div className="lg:col-span-7">
                    <h2 className="section-label">Current Batters</h2>
                    <div className="mt-3 overflow-x-auto rounded-lg border border-line">
                      <table className="w-full min-w-[320px] text-left text-sm">
                        <thead className="border-b border-line bg-surface-muted text-xs text-gray-400">
                          <tr>
                            <th className="px-3.5 py-2.5 font-semibold">Batter</th>
                            <th className="px-3 py-2.5 text-right font-semibold">R</th>
                            <th className="px-3 py-2.5 text-right font-semibold">B</th>
                            <th className="px-3 py-2.5 text-right font-semibold">4s</th>
                            <th className="px-3 py-2.5 text-right font-semibold">6s</th>
                            <th className="px-3.5 py-2.5 text-right font-semibold">SR</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {(inn?.currentBatsmen || []).map((bat) => (
                            <tr key={bat.name}>
                              <td className="px-3.5 py-3 font-medium text-white">
                                {bat.name}
                                {bat.onStrike && (
                                  <span
                                    className="ml-1.5 text-xs font-bold text-cricket"
                                    title="On strike"
                                    aria-label="On strike"
                                  >
                                    *
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-3 text-right font-mono font-bold text-white tabular-nums">
                                {bat.runs ?? 0}
                              </td>
                              <td className="px-3 py-3 text-right font-mono text-gray-400 tabular-nums">
                                {bat.balls ?? 0}
                              </td>
                              <td className="px-3 py-3 text-right font-mono text-sky-300 tabular-nums">
                                {bat.fours ?? 0}
                              </td>
                              <td className="px-3 py-3 text-right font-mono text-cricket-hover tabular-nums">
                                {bat.sixes ?? 0}
                              </td>
                              <td className="px-3.5 py-3 text-right font-mono text-gray-300 tabular-nums">
                                {(bat.strikeRate ?? 0).toFixed(1)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Current bowler & partnership */}
                  <div className="space-y-4 lg:col-span-5">
                    <div>
                      <h2 className="section-label">Current Bowler</h2>
                      {inn?.currentBowler ? (
                        <div className="panel-muted mt-3 p-4">
                          <p className="text-sm font-semibold text-white">
                            {inn.currentBowler.name}
                          </p>
                          <dl className="mt-3 grid grid-cols-4 gap-2 text-center font-mono text-sm tabular-nums">
                            <div>
                              <dt className="font-sans text-[11px] text-gray-400">O</dt>
                              <dd className="font-semibold text-gray-200">{inn.currentBowler.overs}</dd>
                            </div>
                            <div>
                              <dt className="font-sans text-[11px] text-gray-400">R</dt>
                              <dd className="font-semibold text-gray-200">{inn.currentBowler.runsConceded}</dd>
                            </div>
                            <div>
                              <dt className="font-sans text-[11px] text-gray-400">W</dt>
                              <dd className="font-bold text-red-400">{inn.currentBowler.wickets}</dd>
                            </div>
                            <div>
                              <dt className="font-sans text-[11px] text-gray-400">ECO</dt>
                              <dd className="font-semibold text-cricket-hover">
                                {(inn.currentBowler.economy ?? 0).toFixed(2)}
                              </dd>
                            </div>
                          </dl>
                        </div>
                      ) : (
                        <p className="mt-3 text-sm text-gray-500">Bowler data pending.</p>
                      )}
                    </div>

                    <div className="panel-muted flex items-center justify-between px-4 py-3 text-sm">
                      <span className="text-gray-400">Current Partnership</span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {inn?.partnership?.runs ?? 0} runs ({inn?.partnership?.balls ?? 0} balls)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Recent over summaries */}
                <div>
                  <h2 className="section-label">Recent Overs</h2>
                  {!inn?.oversBreakdown?.length ? (
                    <p className="mt-3 text-sm text-gray-500">
                      Over summaries will appear after deliveries are bowled.
                    </p>
                  ) : (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {[...inn.oversBreakdown]
                        .reverse()
                        .slice(0, 6)
                        .map((ov) => (
                          <div key={ov.overNumber} className="panel-muted p-3.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-white">Over {ov.overNumber}</span>
                              <span className="font-mono text-gray-300">
                                {ov.runs} R · {ov.wickets} W
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-gray-400">{ov.bowler}</p>
                            <div className="mt-2.5 flex flex-wrap gap-1">
                              {ov.balls.map((b) => (
                                <BallPill key={b.seq} ball={b} size="sm" />
                              ))}
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Latest commentary preview */}
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="section-label">Latest Commentary</h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('commentary')}
                      className="text-xs font-semibold text-cricket hover:underline"
                    >
                      View all
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {reversedBalls.slice(0, 5).map((b) => (
                      <div
                        key={b.seq}
                        className="flex items-start gap-3 rounded-lg border border-line bg-surface-muted p-3"
                      >
                        <BallPill ball={b} size="sm" />
                        <p className="text-sm text-gray-200">
                          {b.commentary || 'Delivery recorded.'}
                        </p>
                      </div>
                    ))}
                    {reversedBalls.length === 0 && (
                      <p className="text-sm text-gray-500">Waiting for live deliveries...</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* SCORECARD TAB */}
            {activeTab === 'scorecard' && (
              <div className="grid gap-6 lg:grid-cols-2">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Batting — {inn?.battingTeam}
                  </h2>
                  <div className="mt-3 overflow-x-auto rounded-lg border border-line">
                    <table className="w-full min-w-[340px] text-left text-xs sm:text-sm">
                      <thead className="border-b border-line bg-surface-muted text-gray-400">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">Batter</th>
                          <th className="px-2.5 py-2.5 text-right font-semibold">R</th>
                          <th className="px-2.5 py-2.5 text-right font-semibold">B</th>
                          <th className="px-2.5 py-2.5 text-right font-semibold">4s</th>
                          <th className="px-2.5 py-2.5 text-right font-semibold">6s</th>
                          <th className="px-3 py-2.5 text-right font-semibold">SR</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {(inn?.battingCard || []).map((b) => (
                          <tr key={b.name}>
                            <td className="px-3 py-2.5">
                              <p className="font-medium text-white">{b.name}</p>
                              <p className="text-[11px] text-gray-400">
                                {b.isOut ? b.dismissal : 'not out'}
                              </p>
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono font-bold text-white tabular-nums">
                              {b.runs}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono text-gray-400 tabular-nums">
                              {b.balls}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono text-sky-300 tabular-nums">
                              {b.fours}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono text-cricket-hover tabular-nums">
                              {b.sixes}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-gray-300 tabular-nums">
                              {b.strikeRate.toFixed(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h2 className="text-sm font-bold text-white">
                    Bowling — {inn?.bowlingTeam}
                  </h2>
                  <div className="mt-3 overflow-x-auto rounded-lg border border-line">
                    <table className="w-full min-w-[300px] text-left text-xs sm:text-sm">
                      <thead className="border-b border-line bg-surface-muted text-gray-400">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">Bowler</th>
                          <th className="px-2.5 py-2.5 text-right font-semibold">O</th>
                          <th className="px-2.5 py-2.5 text-right font-semibold">R</th>
                          <th className="px-2.5 py-2.5 text-right font-semibold">W</th>
                          <th className="px-3 py-2.5 text-right font-semibold">ECO</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {(inn?.bowlingCard || []).map((bw) => (
                          <tr key={bw.name}>
                            <td className="px-3 py-2.5 font-medium text-white">{bw.name}</td>
                            <td className="px-2.5 py-2.5 text-right font-mono text-gray-300 tabular-nums">
                              {bw.overs}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono text-gray-300 tabular-nums">
                              {bw.runsConceded}
                            </td>
                            <td className="px-2.5 py-2.5 text-right font-mono font-bold text-red-400 tabular-nums">
                              {bw.wickets}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono text-cricket-hover tabular-nums">
                              {bw.economy.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* COMMENTARY TAB */}
            {activeTab === 'commentary' && (
              <div className="max-h-[560px] space-y-2.5 overflow-y-auto pr-1">
                {reversedBalls.length === 0 ? (
                  <EmptyState
                    title="No deliveries yet"
                    description="Live ball-by-ball commentary will appear here automatically."
                  />
                ) : (
                  reversedBalls.map((b) => (
                    <div
                      key={b.seq}
                      className="flex items-start gap-3 rounded-lg border border-line bg-surface-muted p-3.5"
                    >
                      <div className="flex flex-col items-center gap-1 pt-0.5">
                        <span className="font-mono text-[11px] font-semibold text-gray-400 tabular-nums">
                          {b.overNumber !== undefined
                            ? `${Math.max(0, b.overNumber - 1)}.${b.ballInOver ?? 0}`
                            : `#${b.seq}`}
                        </span>
                        <BallPill ball={b} size="sm" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-gray-200">
                            {b.bowlerName
                              ? `${b.bowlerName} to ${b.batsmanName}`
                              : `Delivery #${b.seq}`}
                          </span>
                          {b.wicket && (
                            <span className="status-chip border-red-500/40 bg-red-500/15 text-red-300">
                              WICKET
                            </span>
                          )}
                          {b.extraType === 'WIDE' && (
                            <span className="status-chip border-amber-500/40 bg-amber-500/15 text-amber-300">
                              WIDE
                            </span>
                          )}
                          {b.extraType === 'NO_BALL' && (
                            <span className="status-chip border-amber-500/40 bg-amber-500/15 text-amber-300">
                              NO BALL
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-gray-200">
                          {b.commentary || 'Delivery recorded.'}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* STATISTICS TAB */}
            {activeTab === 'statistics' && (
              <div className="space-y-6">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="panel-muted p-4">
                    <p className="text-xs text-gray-400">Fours / Sixes</p>
                    <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                      {inn?.boundaries?.fours ?? 0} / {inn?.boundaries?.sixes ?? 0}
                    </p>
                  </div>
                  <div className="panel-muted p-4">
                    <p className="text-xs text-gray-400">Extras (W / NB)</p>
                    <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                      {inn?.extras?.total ?? 0}{' '}
                      <span className="text-xs font-normal text-gray-400">
                        ({inn?.extras?.wides ?? 0}W, {inn?.extras?.noBalls ?? 0}NB)
                      </span>
                    </p>
                  </div>
                  <div className="panel-muted p-4">
                    <p className="text-xs text-gray-400">Top Scorer</p>
                    <p className="mt-1 truncate text-sm font-bold text-white">
                      {inn?.topScorer ? `${inn.topScorer.name} (${inn.topScorer.runs})` : '—'}
                    </p>
                  </div>
                  <div className="panel-muted p-4">
                    <p className="text-xs text-gray-400">Top Bowler</p>
                    <p className="mt-1 truncate text-sm font-bold text-white">
                      {inn?.topWicketTaker
                        ? `${inn.topWicketTaker.name} (${inn.topWicketTaker.wickets}W)`
                        : '—'}
                    </p>
                  </div>
                </div>

                <div>
                  <h2 className="section-label">Runs Per Over</h2>
                  <div className="mt-3 h-64 w-full rounded-lg border border-line bg-surface-muted p-3">
                    {chartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#1F2937" />
                          <XAxis
                            dataKey="over"
                            stroke="#9CA3AF"
                            fontSize={12}
                            label={{ value: 'Over', position: 'insideBottom', offset: -2, fill: '#6B7280', fontSize: 11 }}
                          />
                          <YAxis stroke="#9CA3AF" fontSize={12} allowDecimals={false} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#111827',
                              borderColor: '#334155',
                              borderRadius: '0.5rem',
                              fontSize: '12px',
                              color: '#F3F4F6',
                            }}
                          />
                          <Bar dataKey="runs" fill="#22C55E" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-gray-500">
                        Chart populates as overs progress.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
