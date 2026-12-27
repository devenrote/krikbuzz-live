import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, RefreshCw } from 'lucide-react';
import api from '../services/api.js';
import LiveBadge from '../components/LiveBadge.jsx';
import BallPill from '../components/BallPill.jsx';
import Footer from '../components/Footer.jsx';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';

export default function LiveMatchesPage() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMatches = useCallback(async () => {
    try {
      const res = await api.get('/matches');
      setMatches(res.data.matches || []);
      setError('');
    } catch (err) {
      setError(err.friendlyMessage || 'Could not load matches right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMatches();
    const interval = setInterval(fetchMatches, 6000);
    return () => clearInterval(interval);
  }, [fetchMatches]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Live Matches</h1>
            <p className="mt-1 text-sm text-gray-400">
              Active and recent cricket fixtures updated in real time.
            </p>
          </div>
          <button type="button" onClick={fetchMatches} className="btn-secondary py-2 text-xs">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <ErrorBanner message={error} onRetry={fetchMatches} />

        {loading ? (
          <LoadingSpinner label="Loading live matches..." />
        ) : matches.length === 0 ? (
          <EmptyState
            title="No matches available"
            description="Check back soon for live cricket fixtures."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {matches.map((m) => (
              <article key={m.id} className="panel flex flex-col justify-between p-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                    <div className="flex items-center gap-2">
                      <LiveBadge label={m.status === 'COMPLETED' ? 'RESULT' : 'LIVE'} />
                      <span className="status-chip border-line-strong bg-surface-elevated text-gray-300">
                        {m.format}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {m.venue}
                    </span>
                  </div>

                  <h2 className="mt-4 text-base font-bold text-white">{m.title}</h2>

                  {/* Teams & scores */}
                  <div className="mt-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-md font-mono text-xs font-extrabold text-white"
                          style={{ backgroundColor: m.teamA?.color || '#2563EB' }}
                          aria-hidden="true"
                        >
                          {m.teamA?.short}
                        </span>
                        <span className="text-sm font-medium text-gray-200">{m.teamA?.name}</span>
                      </div>
                      <span className="font-mono text-sm font-bold text-white tabular-nums">
                        {m.liveScore?.battingShort === m.teamA?.short
                          ? `${m.liveScore.score} (${m.liveScore.overs})`
                          : m.firstInningsSummary?.battingShort === m.teamA?.short
                            ? `${m.firstInningsSummary.score} (${m.firstInningsSummary.overs})`
                            : 'Yet to bat'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-md font-mono text-xs font-extrabold text-white"
                          style={{ backgroundColor: m.teamB?.color || '#16A34A' }}
                          aria-hidden="true"
                        >
                          {m.teamB?.short}
                        </span>
                        <span className="text-sm font-medium text-gray-200">{m.teamB?.name}</span>
                      </div>
                      <span className="font-mono text-sm font-bold text-white tabular-nums">
                        {m.liveScore?.battingShort === m.teamB?.short
                          ? `${m.liveScore.score} (${m.liveScore.overs})`
                          : m.firstInningsSummary?.battingShort === m.teamB?.short
                            ? `${m.firstInningsSummary.score} (${m.firstInningsSummary.overs})`
                            : 'Yet to bat'}
                      </span>
                    </div>
                  </div>

                  {m.resultSummary && (
                    <p className="mt-3 text-xs font-medium text-cricket-hover">{m.resultSummary}</p>
                  )}

                  {m.liveScore?.recentBalls?.length > 0 && (
                    <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                      <span className="mr-1 text-[11px] font-medium uppercase text-gray-500">
                        Last balls
                      </span>
                      {m.liveScore.recentBalls.slice(-6).map((b) => (
                        <BallPill key={b.seq} ball={b} size="sm" />
                      ))}
                    </div>
                  )}
                </div>

                <Link
                  to={m.id === 'demo' ? '/live' : `/matches/${m.id}`}
                  className="btn-primary mt-5 w-full justify-center"
                >
                  View Match
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
