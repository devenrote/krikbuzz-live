import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, Mail, ShieldCheck, User } from 'lucide-react';
import api from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useMatch } from '../context/MatchContext.jsx';
import Footer from '../components/Footer.jsx';
import { EmptyState, ErrorBanner, LoadingSpinner } from '../components/FeedbackStates.jsx';

export default function ProfilePage() {
  const { user, isAdmin, logout } = useAuth();
  const { matchId } = useMatch();
  const navigate = useNavigate();

  const [predData, setPredData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get(`/matches/${matchId}/predictions`)
      .then((res) => {
        if (active) setPredData(res.data);
      })
      .catch((err) => {
        if (active) setError(err.friendlyMessage || 'Could not load prediction stats.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [matchId]);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 pt-6 sm:px-6">
        <div className="panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-cricket/30 bg-cricket-soft text-cricket-hover">
                <User className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">{user?.name}</h1>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-gray-400">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  {user?.email}
                </p>
              </div>
            </div>

            <span
              className={`status-chip ${
                isAdmin
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                  : 'border-cricket/40 bg-cricket-soft text-cricket-hover'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {user?.role}
            </span>
          </div>

          {/* Account & prediction stats */}
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="panel-muted p-4">
              <dt className="text-xs text-gray-400">Total Points</dt>
              <dd className="mt-1 font-mono text-2xl font-bold text-cricket-hover tabular-nums">
                {predData?.summary?.totalPoints ?? 0}
              </dd>
            </div>
            <div className="panel-muted p-4">
              <dt className="text-xs text-gray-400">Predictions Made</dt>
              <dd className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {predData?.summary?.totalPredictions ?? 0}
              </dd>
            </div>
            <div className="panel-muted col-span-2 p-4 sm:col-span-1">
              <dt className="text-xs text-gray-400">Exact Hits</dt>
              <dd className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                {predData?.summary?.correctPredictions ?? 0}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link to="/predictions" className="btn-primary">
              Make Predictions
            </Link>
            <Link to="/leaderboard" className="btn-secondary">
              View Leaderboard
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                className="btn-secondary border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Admin Dashboard
              </Link>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="btn-secondary border-red-500/40 text-red-300 hover:bg-red-500/10 sm:ml-auto"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Log out
            </button>
          </div>
        </div>

        {/* Prediction history */}
        <section className="panel overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-sm font-bold text-white">Recent Prediction History</h2>
          </div>

          <div className="p-4 sm:p-5">
            <ErrorBanner message={error} />
            {loading ? (
              <LoadingSpinner label="Loading prediction history..." />
            ) : !predData?.predictions?.length ? (
              <EmptyState
                title="No predictions yet"
                description="Your completed and pending predictions will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[380px] text-left text-sm">
                  <thead className="border-b border-line text-xs uppercase text-gray-400">
                    <tr>
                      <th className="pb-2.5 font-semibold">Over</th>
                      <th className="pb-2.5 font-semibold">Pick</th>
                      <th className="pb-2.5 font-semibold">Status</th>
                      <th className="pb-2.5 text-right font-semibold">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {predData.predictions.slice(0, 10).map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 font-mono text-white">Over {p.over}</td>
                        <td className="py-2.5 font-mono text-gray-300">{p.bucket}</td>
                        <td className="py-2.5 text-xs font-medium text-gray-300">{p.status}</td>
                        <td className="py-2.5 text-right font-mono font-bold text-cricket-hover">
                          {p.points !== null && p.points !== undefined ? `+${p.points}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
