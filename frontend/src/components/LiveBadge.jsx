export default function LiveBadge({ label = 'LIVE' }) {
  const isCompleted = label.toUpperCase() === 'RESULT' || label.toUpperCase() === 'COMPLETED';
  return (
    <span
      className={`status-chip ${
        isCompleted
          ? 'border-line-strong bg-surface-elevated text-gray-200'
          : 'border-cricket/40 bg-cricket-soft text-cricket-hover'
      }`}
    >
      {!isCompleted && (
        <span className="h-1.5 w-1.5 rounded-full bg-cricket animate-live-pulse" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}
