export default function Logo({ compact = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cricket font-mono text-sm font-extrabold tracking-tighter text-canvas"
        aria-hidden="true"
      >
        KB
      </span>
      {!compact && (
        <span className="text-base font-extrabold tracking-tight text-white">
          KRIKBUZZ <span className="text-cricket">LIVE</span>
        </span>
      )}
    </div>
  );
}
