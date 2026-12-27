import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Lock, Target } from 'lucide-react';
import api from '../services/api.js';
import { useMatch } from '../context/MatchContext.jsx';
import Footer from '../components/Footer.jsx';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';

const BUCKET_OPTIONS = [
  { key: '0-5', label: '0–5', desc: 'Tight over, low scoring' },
  { key: '6-10', label: '6–10', desc: 'Steady run flow' },
  { key: '11+', label: '11+', desc: 'Big over with boundaries' },
];

const STATUS_META = {
  PENDING: { label: 'Pending', cls: 'border-line-strong bg-surface-elevated text-gray-200' },
  CORRECT: { label: 'Exact (+10)', cls: 'border-cricket/40 bg-cricket-soft text-cricket-hover' },
  ADJACENT: { label: 'Adjacent (+3)', cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300' },
  INCORRECT: { label: 'Missed (0)', cls: 'border-red-500/40 bg-red-500/10 text-red-300' },
};

export default function PredictionsPage() {
  const { matchId, match, refreshLeaderboard } = useMatch();
  const [data, setData] = useState(null);
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [targetOver, setTargetOver] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadPredictions = useCallback(async () => {
    try {
      const res = await api.get(`/matches/${matchId}/predictions`);
      setData(res.data);
      setTargetOver((prev) => {
        if (!prev) return String(res.data.nextOpenOver || '');
        const num = Number(prev);
        if (res.data.nextOpenOver && num < res.data.nextOpenOver) {
          return String(res.data.nextOpenOver);
        }
        return prev;
      });
      setError('');
    } catch (err) {
      setError(err.friendlyMessage || 'Could not load predictions.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadPredictions();
    const timer = setInterval(loadPredictions, 6000);
    return () => clearInterval(timer);
  }, [loadPredictions]);

  const activeBalls = match?.activeInnings?.ballsInCurrentOver ?? data?.ballsInCurrentOver ?? 0;
  const remainingBallsInOver = Math.max(0, 6 - activeBalls);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!targetOver) {
      setError('No upcoming over is currently open for predictions.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(`/matches/${matchId}/predictions`, {
        bucket: selectedBucket,
        over: Number(targetOver),
      });
      setSuccess(
        `Prediction saved: ${res.data.prediction.bucket} runs for Over ${res.data.prediction.over}.`
      );
      await Promise.all([loadPredictions(), refreshLeaderboard()]);
    } catch (err) {
      setError(err.friendlyMessage || 'Could not submit prediction.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingSpinner label="Loading predictions..." />;

  const nextOver = data?.nextOpenOver;
  const overChoices = [];
  if (nextOver && data?.totalOvers) {
    for (let o = nextOver; o <= Math.min(data.totalOvers, nextOver + 3); o++) {
      overChoices.push(o);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 pt-6 sm:px-6">
        {/* Header & personal summary */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Predictions</h1>
            <p className="mt-1 text-sm text-gray-400">
              {match?.title || 'Live Match'} · Innings {data?.inningsNumber ?? 1}
            </p>
          </div>
          <div className="flex gap-2.5">
            <div className="panel-muted px-4 py-2 text-center">
              <p className="text-[11px] font-medium uppercase text-gray-400">Points</p>
              <p className="font-mono text-xl font-bold text-cricket-hover tabular-nums">
                {data?.summary?.totalPoints ?? 0}
              </p>
            </div>
            <div className="panel-muted px-4 py-2 text-center">
              <p className="text-[11px] font-medium uppercase text-gray-400">Exact</p>
              <p className="font-mono text-xl font-bold text-white tabular-nums">
                {data?.summary?.correctPredictions ?? 0}
              </p>
            </div>
          </div>
        </div>

        {/* Scoring rules */}
        <div className="grid grid-cols-3 gap-2.5 text-center text-xs sm:text-sm">
          <div className="panel-muted px-3 py-2.5">
            <span className="font-semibold text-cricket-hover">Exact: 10 pts</span>
          </div>
          <div className="panel-muted px-3 py-2.5">
            <span className="font-semibold text-amber-300">Adjacent: 3 pts</span>
          </div>
          <div className="panel-muted px-3 py-2.5">
            <span className="font-semibold text-gray-300">Incorrect: 0 pts</span>
          </div>
        </div>

        {/* Submission card */}
        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
              <Clock className="h-4 w-4 text-cricket" aria-hidden="true" />
              Current Over: <span className="font-mono font-bold">{data?.currentOver ?? 1}</span>
              {data?.currentOverStarted && (
                <span className="status-chip border-amber-500/40 bg-amber-500/15 text-amber-300">
                  <Lock className="h-3 w-3" aria-hidden="true" /> Locked
                </span>
              )}
            </div>
            <span className="font-mono text-xs text-gray-400 tabular-nums">
              {remainingBallsInOver} legal ball{remainingBallsInOver === 1 ? '' : 's'} left in over
            </span>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <ErrorBanner message={error} />
            {success && (
              <div
                className="flex items-center gap-2 rounded-lg border border-cricket/40 bg-cricket-soft px-4 py-3 text-sm font-medium text-cricket-hover"
                role="status"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                {success}
              </div>
            )}

            {/* Over selector */}
            <div>
              <p className="section-label mb-2">Choose Upcoming Over</p>
              <div className="flex flex-wrap gap-2">
                {overChoices.length > 0 ? (
                  overChoices.map((ov) => {
                    const selected = String(ov) === String(targetOver);
                    return (
                      <button
                        key={ov}
                        type="button"
                        onClick={() => setTargetOver(String(ov))}
                        aria-pressed={selected}
                        className={`min-h-[40px] rounded-lg border px-4 py-2 font-mono text-sm font-semibold transition-colors ${
                          selected
                            ? 'border-cricket bg-cricket-soft text-cricket-hover'
                            : 'border-line-strong bg-canvas text-gray-300 hover:border-gray-500 hover:text-white'
                        }`}
                      >
                        Over {ov}
                      </button>
                    );
                  })
                ) : (
                  <p className="text-sm text-gray-400">
                    Waiting for the next innings to open predictions.
                  </p>
                )}
              </div>
            </div>

            {/* Run bucket selector */}
            <div>
              <p className="section-label mb-2">Predict Total Runs</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {BUCKET_OPTIONS.map((opt) => {
                  const selected = selectedBucket === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSelectedBucket(opt.key)}
                      aria-pressed={selected}
                      className={`rounded-lg border p-4 text-left transition-colors ${
                        selected
                          ? 'border-cricket bg-cricket-soft'
                          : 'border-line-strong bg-canvas hover:border-gray-500'
                      }`}
                    >
                      <p className="font-mono text-xl font-bold text-white">{opt.label} runs</p>
                      <p className="mt-1 text-xs text-gray-400">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || !targetOver}
              className="btn-primary w-full sm:w-auto sm:px-7"
            >
              <Target className="h-4 w-4" aria-hidden="true" />
              {submitting ? 'Submitting...' : `Submit Prediction for Over ${targetOver || '—'}`}
            </button>
          </form>
        </section>

        {/* Prediction history */}
        <section className="panel overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-sm font-bold text-white">Prediction History</h2>
          </div>

          {!data?.predictions?.length ? (
            <div className="p-5">
              <EmptyState
                title="No predictions yet"
                description="Select a run range for the next over to start earning points."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-sm">
                <thead className="border-b border-line bg-surface-muted text-xs uppercase text-gray-400">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Over</th>
                    <th className="px-4 py-3 font-semibold">Your Pick</th>
                    <th className="px-4 py-3 font-semibold">Actual</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.predictions.map((p) => {
                    const meta = STATUS_META[p.status] || STATUS_META.PENDING;
                    return (
                      <tr key={p.id}>
                        <td className="px-5 py-3 font-mono font-semibold text-white">
                          Over {p.over}
                        </td>
                        <td className="px-4 py-3 font-mono text-gray-200">{p.bucket}</td>
                        <td className="px-4 py-3 font-mono text-gray-300">
                          {p.actualRuns !== null && p.actualRuns !== undefined
                            ? `${p.actualRuns} (${p.actualBucket})`
                            : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`status-chip ${meta.cls}`}>{meta.label}</span>
                        </td>
                        <td className="px-5 py-3 text-right font-mono font-bold text-cricket-hover tabular-nums">
                          {p.points !== null && p.points !== undefined ? `+${p.points}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Footer />
    </div>
  );
}
