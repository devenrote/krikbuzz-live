import { MapPin } from 'lucide-react';
import LiveBadge from './LiveBadge.jsx';
import BallPill from './BallPill.jsx';

function TeamCode({ short, color }) {
  return (
    <span
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 font-mono text-xs font-extrabold tracking-tight text-white"
      style={{ backgroundColor: color || '#1D4ED8' }}
      aria-hidden="true"
    >
      {short}
    </span>
  );
}

export default function ScoreboardCard({ match, latestBall }) {
  if (!match) return null;

  const inn = match.activeInnings;
  const battingTeamObj =
    inn?.battingShort === match.teamB?.short ? match.teamB : match.teamA;
  const bowlingTeamObj =
    inn?.battingShort === match.teamB?.short ? match.teamA : match.teamB;

  const recentBalls = inn?.recentBalls?.slice(-8) || [];
  const lastBall = latestBall || recentBalls[recentBalls.length - 1];

  return (
    <section className="panel p-5 sm:p-6" aria-label="Live scoreboard">
      {/* Metadata row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <LiveBadge label={match.status === 'COMPLETED' ? 'RESULT' : 'LIVE'} />
          <span className="status-chip border-line-strong bg-surface-elevated text-gray-300">
            {match.format} · Innings {match.currentInningsNumber}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-gray-400">
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          {match.venue}
        </span>
      </div>

      {/* Main score + key metrics */}
      <div className="mt-5 flex flex-col justify-between gap-5 md:flex-row md:items-center">
        <div className="flex items-center gap-3.5">
          <TeamCode short={inn?.battingShort || match.teamA.short} color={battingTeamObj?.color} />
          <div>
            <p className="text-sm font-medium text-gray-300">
              {inn?.battingTeam || match.teamA.name}{' '}
              <span className="text-gray-500">vs {bowlingTeamObj?.name}</span>
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
              <span
                className="font-mono text-3xl font-extrabold tracking-tight text-white tabular-nums sm:text-4xl"
                aria-label={`Score ${inn?.score || '0/0'}`}
              >
                {inn?.score || '0/0'}
              </span>
              <span className="font-mono text-base font-medium text-gray-400 tabular-nums">
                ({inn?.overs || '0.0'} ov)
              </span>
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="panel-muted px-3 py-2 sm:px-4">
            <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              Run Rate
            </dt>
            <dd className="mt-0.5 font-mono text-lg font-bold text-white tabular-nums">
              {(inn?.runRate ?? 0).toFixed(2)}
            </dd>
          </div>
          <div className="panel-muted px-3 py-2 sm:px-4">
            <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              P&apos;ship
            </dt>
            <dd className="mt-0.5 font-mono text-lg font-bold text-white tabular-nums">
              {inn?.partnership?.runs ?? 0}
              <span className="ml-0.5 text-xs font-normal text-gray-400">
                ({inn?.partnership?.balls ?? 0})
              </span>
            </dd>
          </div>
          <div className="panel-muted px-3 py-2 sm:px-4">
            <dt className="text-[11px] font-medium uppercase tracking-wide text-gray-400">
              {inn?.targetScore ? 'Need' : 'Extras'}
            </dt>
            <dd className="mt-0.5 font-mono text-lg font-bold text-cricket-hover tabular-nums">
              {inn?.targetScore
                ? `${inn.runsRequired}`
                : inn?.extras?.total ?? 0}
            </dd>
          </div>
        </dl>
      </div>

      {/* Match result / target banner */}
      {match.resultSummary ? (
        <div className="mt-4 rounded-lg border border-cricket/40 bg-cricket-soft px-3.5 py-2.5 text-sm font-medium text-cricket-hover">
          {match.resultSummary} — A new match will begin shortly.
        </div>
      ) : inn?.targetScore ? (
        <div className="mt-4 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs text-sky-200 sm:text-sm">
          Target <strong>{inn.targetScore}</strong> · Need{' '}
          <strong className="font-mono">{inn.runsRequired}</strong> off{' '}
          <strong className="font-mono">{inn.ballsRemaining}</strong> balls · RRR:{' '}
          <strong className="font-mono">{inn.requiredRunRate?.toFixed(2) ?? '—'}</strong>
        </div>
      ) : null}

      {/* Latest commentary line */}
      {lastBall?.commentary && (
        <p className="mt-4 rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm leading-relaxed text-gray-200 animate-fade-slide">
          {lastBall.commentary}
        </p>
      )}

      {/* Recent deliveries */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Recent
        </span>
        {recentBalls.length > 0 ? (
          recentBalls.map((b) => <BallPill key={b.seq} ball={b} />)
        ) : (
          <span className="text-xs text-gray-500">Waiting for first delivery...</span>
        )}
      </div>
    </section>
  );
}
