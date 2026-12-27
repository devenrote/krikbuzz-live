import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  MessageSquare,
  Target,
  Trophy,
} from 'lucide-react';
import LiveBadge from '../components/LiveBadge.jsx';
import BallPill from '../components/BallPill.jsx';
import Footer from '../components/Footer.jsx';
import { useMatch } from '../context/MatchContext.jsx';

const highlights = [
  {
    icon: Activity,
    title: 'Live Ball-by-Ball Scores',
    description:
      'Follow every delivery as it happens with instant scoreboard updates, full scorecards, and over summaries.',
  },
  {
    icon: Target,
    title: 'Over Predictions',
    description:
      'Predict total runs before each over begins. Score 10 points for an exact call and 3 points for an adjacent range.',
  },
  {
    icon: Trophy,
    title: 'Real-Time Leaderboard',
    description:
      'Track your rank against fellow cricket fans with standings updated automatically after every scored over.',
  },
  {
    icon: Bot,
    title: 'AI Cricket Assistant',
    description:
      'Ask questions about top scorers, wickets, run rates, and recent overs and get instant answers backed by match data.',
  },
  {
    icon: MessageSquare,
    title: 'Live Fan Zone',
    description:
      'Share reactions with fans during every over in a moderated, match-specific live chat room.',
  },
];

const steps = [
  {
    step: '1',
    title: 'Join in seconds',
    description: 'Create your free account to unlock predictions, live chat, and the AI assistant.',
  },
  {
    step: '2',
    title: 'Follow live action',
    description: 'Watch ball-by-ball updates, batting and bowling cards, and match momentum.',
  },
  {
    step: '3',
    title: 'Predict & climb ranks',
    description: 'Call runs before each over starts and earn points on the live leaderboard.',
  },
];

export default function LandingPage() {
  const { match, loading } = useMatch();
  const inn = match?.activeInnings;

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <div className="mx-auto w-full max-w-7xl flex-1 px-4 pt-10 sm:px-6 lg:pt-16">
        {/* Hero */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <LiveBadge label="LIVE CRICKET" />
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Every Ball. Every Moment. <span className="text-cricket">Live.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-gray-300">
              Follow every delivery, make match predictions, compete with fans and experience
              cricket intelligence powered by AI.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/live" className="btn-primary px-5 py-2.5">
                Watch Live Match
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/predictions" className="btn-secondary px-5 py-2.5">
                Explore Predictions
              </Link>
            </div>
          </div>

          {/* Live Match Preview (real API data only) */}
          <div className="lg:col-span-5">
            <div className="panel p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
                <LiveBadge label={match?.status === 'COMPLETED' ? 'RESULT' : 'LIVE NOW'} />
                <span className="text-xs font-medium text-gray-400">
                  {match?.format || 'T20'}
                </span>
              </div>

              {loading && !match ? (
                <div className="py-10 text-center text-sm text-gray-400">
                  Loading live match preview...
                </div>
              ) : match ? (
                <>
                  <p className="mt-4 text-sm font-semibold text-gray-200">{match.title}</p>
                  <p className="mt-0.5 text-xs text-gray-400">{match.venue}</p>

                  <div className="mt-4 flex items-baseline justify-between gap-4">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                        {inn?.battingShort || match.teamA?.short}
                      </span>
                      <p className="font-mono text-3xl font-extrabold text-white tabular-nums">
                        {inn?.score || '0/0'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-base font-semibold text-gray-200 tabular-nums">
                        {inn?.overs || '0.0'} ov
                      </p>
                      <p className="text-xs font-medium text-cricket-hover tabular-nums">
                        Run Rate {(inn?.runRate ?? 0).toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-line pt-4">
                    {(inn?.recentBalls?.slice(-6) || []).map((b) => (
                      <BallPill key={b.seq} ball={b} size="sm" />
                    ))}
                    {(!inn?.recentBalls || inn.recentBalls.length === 0) && (
                      <span className="text-xs text-gray-500">Match about to start...</span>
                    )}
                  </div>

                  <Link
                    to="/live"
                    className="btn-secondary mt-5 w-full justify-center"
                  >
                    Open Match Centre
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <div className="py-8 text-center text-sm text-gray-400">
                  Live match preview is temporarily unavailable.
                  <Link to="/matches" className="mt-3 block font-semibold text-cricket hover:underline">
                    Browse Matches
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Feature highlights */}
        <section className="mt-16 sm:mt-20">
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Everything you need on match day
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-gray-400">
            Designed for fans who want fast scores, friendly competition, and clear match insights.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {highlights.map(({ icon: Icon, title, description }) => (
              <div key={title} className="panel p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface-elevated text-cricket">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mt-16 sm:mt-20">
          <h2 className="text-2xl font-bold tracking-tight text-white">How it works</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {steps.map(({ step, title, description }) => (
              <div key={step} className="panel-muted p-5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-cricket-soft font-mono text-xs font-bold text-cricket-hover">
                  {step}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-white">{title}</h3>
                <p className="mt-1 text-sm text-gray-400">{description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="panel mt-16 flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-8">
          <div>
            <h2 className="text-xl font-bold text-white">Ready for the next over?</h2>
            <p className="mt-1 text-sm text-gray-400">
              Jump into the live match centre or make your prediction for the upcoming over.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/live" className="btn-primary">
              Watch Live Match
            </Link>
            <Link to="/signup" className="btn-secondary">
              Create Free Account
            </Link>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
