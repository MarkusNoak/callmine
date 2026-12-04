import type { Forecast } from '@/lib/insights/forecast'

const W = 640
const H = 220
const PAD = { l: 52, r: 16, t: 14, b: 26 }

const short = (kr: number) =>
  kr >= 1_000_000
    ? `${(kr / 1_000_000).toFixed(1).replace('.', ',')} mn`
    : kr >= 1000
      ? `${Math.round(kr / 1000)} tkr`
      : `${Math.round(kr)} kr`

/** Ackumulerat vunnet per dag, med en streckad prognos och bandet fram till månadsskiftet. */
export function ForecastChart({ f }: { f: Forecast }) {
  const top = Math.max(f.high, f.won, 1) * 1.08
  const x = (day: number) => PAD.l + (day / f.daysInMonth) * (W - PAD.l - PAD.r)
  const y = (kr: number) => H - PAD.b - (kr / top) * (H - PAD.t - PAD.b)

  // Linjen börjar på noll vid månadens start och tar ett steg per dag.
  const points = [[0, 0], ...f.daily.map((v, i) => [i + 1, v])] as const
  const line = points.map(([d, v], i) => `${i ? 'L' : 'M'}${x(d).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
  const area = `${line} L${x(f.day).toFixed(1)} ${y(0)} L${x(0)} ${y(0)} Z`
  const band = `M${x(f.day)} ${y(f.won)} L${x(f.daysInMonth)} ${y(f.high)} L${x(f.daysInMonth)} ${y(f.low)} Z`
  const ticks = [0, 0.5, 1].map((t) => t * top)
  const days = [1, 8, 15, 22, f.daysInMonth].filter((d, i, a) => a.indexOf(d) === i)

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="forecast-chart"
      role="img"
      aria-label={`Vunnet per dag i ${f.month} med prognos till månadens slut`}
    >
      <defs>
        <linearGradient id="fc-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#e9d8a6" stopOpacity=".28" />
          <stop offset="1" stopColor="#e9d8a6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="fc-band" x1="0" x2="1">
          <stop offset="0" stopColor="#b9b4ff" stopOpacity=".05" />
          <stop offset="1" stopColor="#b9b4ff" stopOpacity=".22" />
        </linearGradient>
      </defs>

      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="fc-grid" />
          <text x={PAD.l - 8} y={y(t) + 3} textAnchor="end" className="fc-label">
            {short(t)}
          </text>
        </g>
      ))}
      {days.map((d) => (
        <text key={d} x={x(d)} y={H - 8} textAnchor="middle" className="fc-label">
          {d}
        </text>
      ))}

      <path d={band} fill="url(#fc-band)" />
      <line x1={x(f.daysInMonth)} x2={x(f.daysInMonth)} y1={y(f.high)} y2={y(f.low)} className="fc-edge" />
      <path d={area} fill="url(#fc-area)" />
      <path d={line} className="fc-line" />
      <path d={`M${x(f.day)} ${y(f.won)} L${x(f.daysInMonth)} ${y(f.expected)}`} className="fc-projection" />

      <line x1={x(f.day)} x2={x(f.day)} y1={PAD.t} y2={H - PAD.b} className="fc-today" />
      <circle cx={x(f.day)} cy={y(f.won)} r="4" className="fc-dot" />
      <circle cx={x(f.daysInMonth)} cy={y(f.expected)} r="3.5" className="fc-end" />
      <text x={x(f.day) + 6} y={PAD.t + 9} className="fc-label">
        I dag
      </text>
    </svg>
  )
}
