/**
 * Sannolikheten som ett instrument: en gradering runt om, där strecken fram
 * till värdet lyser. Samma formspråk som stjärnkartan.
 */
export function Dial({ value, size = 112 }: { value: number | null; size?: number }) {
  const v = Math.max(0, Math.min(100, value ?? 0))
  const color = v >= 75 ? 'var(--score-hi)' : v >= 50 ? 'var(--score-mid)' : 'var(--score-lo)'
  const c = size / 2
  const ticks = Array.from({ length: 50 }, (_, i) => i * 2)
  const at = (p: number, r: number) => {
    const a = ((p / 100) * 360 - 90) * (Math.PI / 180)
    return [c + Math.cos(a) * r, c + Math.sin(a) * r]
  }
  const [mx, my] = at(v, c - 15)
  return (
    <span className="dial relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} title={`Sannolikhet ${v} av 100`}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0" aria-hidden>
        <circle cx={c} cy={c} r={c - 15} fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth=".75" />
        <circle cx={c} cy={c} r={c - 26} fill="none" stroke="#fff" strokeOpacity=".05" strokeWidth=".75" strokeDasharray="1 3" />
        {ticks.map((p, i) => {
          const major = p % 10 === 0
          const [x1, y1] = at(p, c - 2)
          const [x2, y2] = at(p, c - (major ? 10 : 7))
          const on = p < v
          return (
            <line
              key={p}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={on ? undefined : '#fff'}
              strokeOpacity={on ? 0.95 : major ? 0.22 : 0.1}
              strokeWidth={major ? 1.3 : 1}
              strokeLinecap="round"
              className={on ? 'dial-tick' : undefined}
              style={on ? ({ '--d': `${i * 18}ms`, stroke: color } as React.CSSProperties) : undefined}
            />
          )
        })}
        <circle cx={mx} cy={my} r="2.6" style={{ fill: color }} className="dial-tick" />
      </svg>
      <span className="relative flex flex-col items-center leading-none">
        <span className="font-mono text-[24px] tabular-nums" style={{ color: v >= 50 ? color : undefined }}>
          {v}
        </span>
        <span className="mt-1 font-mono text-[9px] tracking-[0.14em] text-faint uppercase">procent</span>
      </span>
    </span>
  )
}
