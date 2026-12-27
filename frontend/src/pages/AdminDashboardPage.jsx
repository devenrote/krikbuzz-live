import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  MessageSquare,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Square,
  Target,
  Users,
} from 'lucide-react';
import api from '../services/api.js';
import { useMatch } from '../context/MatchContext.jsx';
import Footer from '../components/Footer.jsx';
import { ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';

export default function AdminDashboardPage() {
  const { matchId, match, refreshMatch } = useMatch();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadStats = useCallback(async () => {
    try {
      const res = await api.get(`/matches/${matchId}/admin/stats`);
      setStats(res.data.stats);
      setError('');
    } catch (err) {
      setError(err.friendlyMessage || 'Could not load admin statistics.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadStats();
    const timer = setInterval(loadStats, 4000);
    return () => clearInterval(timer);
  }, [loadStats]);

  async function runAction(action) {
    setBusy(true);
    setError('');
    setFeedback('');
    try {
      const res = await api.post(`/matches/${matchId}/simulate`, { action });
      setFeedback(`Action "${action}" completed (status: ${res.data.status}).`);
      await Promise.all([loadStats(), refreshMatch()]);
    } catch (err) {
      setError(err.friendlyMessage || `Action "${action}" failed.`);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingSpinner label="Loading admin dashboard..." />;

  const kpis = [
    { label: 'Connected Clients', value: stats?.connectedClients ?? 0, icon: Users },
    { label: 'Deliveries Recorded', value: stats?.totalBalls ?? 0, icon: Activity },
    { label: 'Total Predictions', value: stats?.totalPredictions ?? 0, icon: Target },
    { label: 'Chat Messages', value: stats?.totalChatMessages ?? 0, icon: MessageSquare },
  ];

  const inn = match?.activeInnings;

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-white">
              <ShieldCheck className="h-6 w-6 text-amber-400" aria-hidden="true" />
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-gray-400">
              Match <strong className="font-mono text-gray-200">{matchId}</strong> · Current score:{' '}
              <strong className="font-mono text-white">
                {inn?.battingShort || 'IND'} {inn?.score || '0/0'} ({inn?.overs || '0.0'} ov)
              </strong>
            </p>
          </div>
          <button type="button" onClick={loadStats} className="btn-secondary py-2 text-xs">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <ErrorBanner message={error} />
        {feedback && (
          <div
            className="rounded-lg border border-cricket/40 bg-cricket-soft px-4 py-3 text-sm font-medium text-cricket-hover"
            role="status"
          >
            {feedback}
          </div>
        )}

        {/* KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map(({ label, value, icon: Icon }) => (
            <div key={label} className="panel p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-gray-400">
                  {label}
                </span>
                <Icon className="h-4 w-4 text-cricket" aria-hidden="true" />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">{value}</p>
            </div>
          ))}
        </div>

        {/* Simulator controls */}
        <section className="panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
            <div>
              <h2 className="text-base font-bold text-white">Simulator Controls</h2>
              <p className="mt-0.5 text-xs text-gray-400">
                Loop:{' '}
                <strong
                  className={stats?.simulatorLoopActive ? 'text-cricket-hover' : 'text-amber-300'}
                >
                  {stats?.simulatorLoopActive ? 'RUNNING' : 'STOPPED'}
                </strong>{' '}
                · Sequence #{stats?.lastSeq ?? 0} · Innings {stats?.currentInningsNumber ?? 1}
              </p>
            </div>
            <span className="status-chip border-line-strong bg-surface-elevated text-gray-200">
              {stats?.status}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('start')}
              className="btn-primary"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              Start Simulator
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('stop')}
              className="btn-secondary border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              Pause Simulator
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('step')}
              className="btn-secondary"
            >
              <SkipForward className="h-4 w-4" aria-hidden="true" />
              Simulate 1 Ball
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('reset')}
              className="btn-secondary border-red-500/40 text-red-300 hover:bg-red-500/10"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              New Match Series
            </button>
          </div>
        </section>

        {/* Cumulative stats */}
        <section className="panel p-6">
          <h2 className="text-sm font-bold text-white">Cumulative Match Stats</h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="panel-muted p-4">
              <dt className="text-xs text-gray-400">Registered Users</dt>
              <dd className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {stats?.totalUsers ?? 0}
              </dd>
            </div>
            <div className="panel-muted p-4">
              <dt className="text-xs text-gray-400">Wickets Recorded</dt>
              <dd className="mt-1 font-mono text-2xl font-bold text-red-400 tabular-nums">
                {stats?.totalWickets ?? 0}
              </dd>
            </div>
            <div className="panel-muted p-4">
              <dt className="text-xs text-gray-400">Boundaries (4s &amp; 6s)</dt>
              <dd className="mt-1 font-mono text-2xl font-bold text-sky-400 tabular-nums">
                {stats?.totalBoundaries ?? 0}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <Footer />
    </div>
  );
}
