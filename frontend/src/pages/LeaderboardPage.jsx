import { useCallback, useEffect, useState } from 'react';
import { Award, Medal, RefreshCw, Trophy } from 'lucide-react';
import api from '../services/api.js';
import { useMatch } from '../context/MatchContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import Footer from '../components/Footer.jsx';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';

export default function LeaderboardPage() {
  const { matchId, leaderboard: liveLeaderboard, refreshLeaderboard } = useMatch();
  const { user } = useAuth();
  const [rows, setRows] = useState(liveLeaderboard || []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await api.get(`/matches/${matchId}/leaderboard`);
      setRows(res.data.leaderboard || []);
      setError('');
    } catch (err) {
      setError(err.friendlyMessage || 'Could not load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  // Keep synced when WebSocket pushes new leaderboard updates
  useEffect(() => {
    if (liveLeaderboard && liveLeaderboard.length > 0) {
      setRows(liveLeaderboard);
      setLoading(false);
    }
  }, [liveLeaderboard]);

  const topThree = rows.slice(0, 3);
  const podiumOrder = [topThree[1], topThree[0], topThree[2]].filter(Boolean);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Leaderboard</h1>
            <p className="mt-1 text-sm text-gray-400">
              Rankings update automatically after every over is scored.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              Promise.all([loadLeaderboard(), refreshLeaderboard()]);
            }}
            className="btn-secondary py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <ErrorBanner message={error} onRetry={loadLeaderboard} />

        {loading ? (
          <LoadingSpinner label="Loading leaderboard..." />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No rankings yet"
            description="Submit over predictions to appear on the leaderboard once overs are scored."
          />
        ) : (
          <>
            {/* Top 3 */}
            <div className="grid items-end gap-4 sm:grid-cols-3">
              {podiumOrder.map((entry) => {
                const isFirst = entry.rank === 1;
                const isSecond = entry.rank === 2;
                const Icon = isFirst ? Trophy : isSecond ? Medal : Award;
                const accent = isFirst
                  ? 'border-amber-400/50 text-amber-400'
                  : isSecond
                    ? 'border-slate-400/40 text-slate-300'
                    : 'border-orange-500/40 text-orange-400';

                return (
                  <div
                    key={entry.userId}
                    className={`panel flex flex-col items-center p-5 text-center ${accent} ${
                      isFirst ? 'sm:order-2 sm:py-7' : isSecond ? 'sm:order-1' : 'sm:order-3'
                    }`}
                  >
                    <Icon className="h-7 w-7" aria-hidden="true" />
                    <span className="mt-2 font-mono text-xs font-semibold uppercase text-gray-400">
                      Rank #{entry.rank}
                    </span>
                    <h2 className="mt-1 max-w-full truncate text-base font-bold text-white">
                      {entry.name}
                    </h2>
                    <p className="mt-2.5 font-mono text-2xl font-extrabold text-cricket-hover tabular-nums">
                      {entry.totalPoints}
                      <span className="ml-1 text-xs font-medium text-gray-400">pts</span>
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      {entry.correctPredictions} exact of {entry.totalPredictions}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Full table */}
            <div className="panel overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead className="border-b border-line bg-surface-muted text-xs uppercase text-gray-400">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Rank</th>
                      <th className="px-4 py-3 font-semibold">Fan</th>
                      <th className="px-4 py-3 text-right font-semibold">Points</th>
                      <th className="px-4 py-3 text-right font-semibold">Correct</th>
                      <th className="px-5 py-3 text-right font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {rows.map((row) => {
                      const isMe = user?.id === row.userId;
                      return (
                        <tr
                          key={row.userId}
                          className={isMe ? 'bg-cricket-soft text-white' : 'text-gray-200'}
                        >
                          <td className="px-5 py-3 font-mono font-bold tabular-nums">#{row.rank}</td>
                          <td className="px-4 py-3 font-medium">
                            {row.name}
                            {isMe && (
                              <span className="ml-2 status-chip border-cricket/40 bg-cricket-soft text-cricket-hover">
                                You
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-cricket-hover tabular-nums">
                            {row.totalPoints}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-gray-300 tabular-nums">
                            {row.correctPredictions}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-gray-400 tabular-nums">
                            {row.totalPredictions}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      <Footer />
    </div>
  );
}
