import type { Analysis } from '@/lib/analyze'
import { curvePoints } from './call-timeline'

/** Samtalets chanskurva i miniatyr, så att ringlistan visar hur samtalet gick. */
export function Spark({ signals, score, duration }: { signals: Analysis['signals']; score: number; duration: number }) {
  const W = 120
  const H = 30
  const { base, points } = curvePoints(signals, score)
  const total = Math.max(duration, ...points.map((p) => p.t), 1)
  const x = (t: number) => (t / total) * W
  const y = (v: number) => 3 + (1 - v / 100) * (H - 6)
  let d = `M0 ${y(base)}`
  let prev = base
  for (const p of points) {
    d += ` L${x(p.t) - 4} ${y(prev)} L${x(p.t)} ${y(p.v)}`
    prev = p.v
  }
  d += ` L${W} ${y(prev)}`
  const id = `spark-${Math.round(score)}-${points.length}`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[30px] w-[120px] overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".25" />
          <stop offset="1" stopColor="#e9d8a6" />
        </linearGradient>
      </defs>
      <path d={`${d} L${W} ${H} L0 ${H} Z`} fill="#b9b4ff" fillOpacity=".08" />
      <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx={W} cy={y(prev)} r="2.5" fill="#e9d8a6" style={{ filter: 'drop-shadow(0 0 4px #e9d8a6)' }} />
    </svg>
  )
}
