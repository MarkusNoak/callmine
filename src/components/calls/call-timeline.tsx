import type { Analysis } from '@/lib/analyze'
import { formatTime, SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'
import type { Turn } from '@/types'

export const toSeconds = (mmss: string) => {
  const [m, s] = mmss.split(':').map(Number)
  return (m || 0) * 60 + (s || 0)
}

// Hur mycket en signal flyttar chansen till affär, i godtyckliga steg.
const WEIGHT: Record<string, number> = {
  buying_signal: 3,
  missed_close: 2,
  upsell: 2,
  cross_sell: 2,
  churn_risk: -1.5,
}

const W = 1000
const H = 200
const PAD = 14

/**
 * Chansen till affär genom samtalet. Kurvan börjar lågt, rör sig vid varje
 * signal och landar på samtalets poäng. Under kurvan syns vem som pratade.
 */
export function CallTimeline({
  turns,
  duration,
  seller,
  signals,
  score,
}: {
  turns: Turn[]
  duration: number
  seller: string | undefined
  signals: Analysis['signals']
  score: number
}) {
  const total = Math.max(duration, ...turns.map((t) => t.end), 1)
  const pct = (s: number) => Math.min(100, (s / total) * 100)
  const base = Math.min(20, score)

  const ordered = signals.map((s, i) => ({ ...s, n: i + 1, t: toSeconds(s.timestamp) })).sort((a, b) => a.t - b.t)
  let cum = 0
  const cums = ordered.map((s) => (cum += WEIGHT[s.type] ?? 1))
  const final = cum
  const valueAt = (c: number) => (final > 0 ? base + ((score - base) * c) / final : score)
  const points = ordered.map((s, i) => ({ ...s, v: Math.max(2, Math.min(98, valueAt(cums[i]))) }))

  const x = (sec: number) => (pct(sec) / 100) * W
  const y = (v: number) => PAD + (1 - v / 100) * (H - PAD * 2)
  // Mjuka steg: kurvan håller nivån och böjer sig upp eller ned vid varje signal.
  let d = `M0 ${y(base)}`
  let prev = { x: 0, v: base }
  for (const p of points) {
    const px = x(p.t)
    const rise = Math.min(40, Math.max(14, (px - prev.x) * 0.5))
    d += ` L${Math.max(prev.x, px - rise)} ${y(prev.v)} C ${px - rise / 3} ${y(prev.v)}, ${px - rise / 3} ${y(p.v)}, ${px} ${y(p.v)}`
    prev = { x: px, v: p.v }
  }
  d += ` L${W} ${y(prev.v)}`
  const area = `${d} L${W} ${H} L0 ${H} Z`

  return (
    <div>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="draw block h-[200px] w-full" aria-hidden>
          <defs>
            <linearGradient id="curve-line" x1="0" x2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity=".35" />
              <stop offset="1" stopColor="#e9d8a6" />
            </linearGradient>
            <linearGradient id="curve-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#b9b4ff" stopOpacity=".22" />
              <stop offset="1" stopColor="#b9b4ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[25, 50, 75].map((g) => (
            <line key={g} x1="0" x2={W} y1={y(g)} y2={y(g)} stroke="#fff" strokeOpacity=".09" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
          ))}
          <path d={area} fill="url(#curve-fill)" />
          <path
            d={d}
            fill="none"
            stroke="url(#curve-line)"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            style={{ filter: 'drop-shadow(0 0 6px rgb(233 216 166 / .6))' }}
          />
          <path d={d} fill="none" stroke="#fff" strokeWidth="3" pathLength={1} className="comet" style={{ filter: 'drop-shadow(0 0 6px #fff)' }} />
        </svg>
        <span className="absolute top-0 right-0 font-mono text-[10.5px] text-white/35">100</span>
        <span className="absolute right-0 bottom-0 font-mono text-[10.5px] text-white/35">0</span>
        {points.map((p) => (
          <span
            key={p.n}
            className="rise absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${pct(p.t)}%`, top: `${(y(p.v) / H) * 100}%`, '--delay': `${0.4 + p.n * 0.15}s` } as React.CSSProperties}
            title={`${SIGNAL_LABELS[p.type] ?? p.type} vid ${p.timestamp}`}
          >
            <span
              className="flex size-[22px] items-center justify-center rounded-full font-mono text-[10.5px] text-white ring-4 ring-[#0b0c10] shadow-[0_0_16px_currentColor]"
              style={{ background: SIGNAL_COLORS[p.type] }}
            >
              {p.n}
            </span>
          </span>
        ))}
      </div>

      <div className="mt-4 space-y-1.5">
        {[true, false].map((isSeller) => (
          <div key={String(isSeller)} className="grid grid-cols-[56px_1fr] items-center gap-3">
            <span className="text-[11px] text-white/50">{isSeller ? 'Säljare' : 'Kund'}</span>
            <div className="relative h-[5px] rounded-full bg-white/8">
              {turns
                .filter((t) => (t.speaker === seller) === isSeller)
                .map((t, i) => (
                  <i
                    key={i}
                    className={`absolute inset-y-0 rounded-full ${isSeller ? 'bg-white' : 'bg-[#b9b4ff]'}`}
                    style={{ left: `${pct(t.start)}%`, width: `max(3px, ${pct(t.end - t.start)}%)` }}
                  />
                ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-[56px_1fr] gap-3 font-mono text-[10.5px] text-white/35">
        <span />
        <span className="flex justify-between">
          <span>00:00</span>
          <span>{formatTime(total)}</span>
        </span>
      </div>
    </div>
  )
}
