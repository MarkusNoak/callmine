/** Poängen som en liten etikett, starkare färg ju högre. */
export function Score({ value }: { value: number | null }) {
  if (value == null) return <span className="text-sm text-faint">–</span>
  const tone =
    value >= 80
      ? 'bg-accent-soft text-accent-ink'
      : value >= 50
        ? 'bg-[#f1f2f8] text-ink'
        : 'bg-[#f6f7f9] text-muted'
  return (
    <span className={`inline-block min-w-9 rounded-lg px-2 py-1 text-center text-[12.5px] font-semibold tabular-nums ${tone}`}>
      {value}
    </span>
  )
}

/** Poängen som en ring, för leadets sida. */
export function ScoreRing({ value }: { value: number }) {
  const r = 30
  const c = 2 * Math.PI * r
  return (
    <div className="relative size-20 shrink-0" role="img" aria-label={`Sannolikhet ${value} av 100`}>
      <svg viewBox="0 0 72 72" className="size-full -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" stroke="#eceef5" strokeWidth="5" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          stroke="url(#ring)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * c} ${c}`}
        />
        <defs>
          <linearGradient id="ring" x1="0" x2="1">
            <stop offset="0" stopColor="#5b6cff" />
            <stop offset="1" stopColor="#a06bff" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center">
        <b className="text-[22px] leading-none font-semibold tracking-tight tabular-nums">{value}</b>
        <span className="mt-0.5 text-[10px] text-muted">av 100</span>
      </span>
    </div>
  )
}
