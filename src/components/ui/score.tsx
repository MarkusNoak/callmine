/**
 * Poängen som en glödande ring: hur stor del av cirkeln som är fylld är
 * sannolikheten. Grön när den är hög, neutral i mitten, grå när den är låg.
 * Guld är reserverat för pengar, så poängen använder det inte.
 */
export function Score({ value, large = false }: { value: number | null; large?: boolean }) {
  if (value == null) return <span className="text-sm text-faint">–</span>
  const color = value >= 75 ? 'var(--score-hi)' : value >= 50 ? 'var(--score-mid)' : 'var(--score-lo)'
  const size = large ? 64 : 36
  const r = large ? 27 : 15
  const c = 2 * Math.PI * r
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} title={`Sannolikhet ${value} av 100`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: 'rgb(var(--fg-rgb) / .1)' }} strokeWidth={large ? 4 : 3} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={large ? 4 : 3}
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * c} ${c}`}
          className="ring-draw"
          style={{ stroke: color, '--c': c } as React.CSSProperties}
        />
      </svg>
      <span className={`relative font-mono tabular-nums ${large ? 'text-[19px]' : 'text-[11.5px]'}`} style={{ color: value >= 50 ? color : undefined }}>
        {value}
      </span>
    </span>
  )
}

export const confidence = (score: number | null) =>
  (score ?? 0) >= 75 ? 'Hög säkerhet' : (score ?? 0) >= 50 ? 'Medelhög säkerhet' : 'Låg säkerhet'
