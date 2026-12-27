export default function BallPill({ ball, size = 'md' }) {
  const label =
    ball.label ||
    (ball.wicket
      ? 'W'
      : ball.extraType === 'WIDE'
        ? ball.runs > 1
          ? `Wd+${ball.runs - 1}`
          : 'Wd'
        : ball.extraType === 'NO_BALL'
          ? ball.batterRuns > 0
            ? `Nb+${ball.batterRuns}`
            : 'Nb'
          : String(ball.runs ?? 0));

  let tone = 'border-line-strong bg-surface-elevated text-gray-200';
  let srType = `${ball.runs ?? 0} runs`;

  if (ball.wicket) {
    tone = 'border-red-500/60 bg-red-500/15 text-red-300';
    srType = 'Wicket';
  } else if (ball.extraType === 'WIDE' || ball.extraType === 'NO_BALL') {
    tone = 'border-amber-500/50 bg-amber-500/15 text-amber-300';
    srType = ball.extraType === 'WIDE' ? 'Wide extra' : 'No ball extra';
  } else if (ball.runs === 6 || ball.batterRuns === 6) {
    tone = 'border-cricket/60 bg-cricket/20 text-cricket-hover';
    srType = 'Six runs';
  } else if (ball.runs === 4 || ball.batterRuns === 4) {
    tone = 'border-sky-500/50 bg-sky-500/15 text-sky-300';
    srType = 'Four runs';
  } else if (ball.runs === 0) {
    tone = 'border-line bg-canvas text-gray-400';
    srType = 'Dot ball';
  }

  const sizeClass =
    size === 'sm'
      ? 'h-7 min-w-[1.75rem] px-1.5 text-xs'
      : 'h-8 min-w-[2rem] px-2 text-xs font-bold';

  return (
    <span
      className={`inline-flex items-center justify-center rounded-md border font-mono font-semibold tabular-nums ${tone} ${sizeClass}`}
      aria-label={srType}
      title={ball.commentary || srType}
    >
      {label}
    </span>
  );
}
