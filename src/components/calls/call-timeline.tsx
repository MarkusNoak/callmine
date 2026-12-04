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
  // Ett missat avslut höjer inte chansen: det är där affären borde ha bokats.
  missed_close: 0,
  upsell: 2,
  cross_sell: 2,
  churn_risk: -1.5,
}

// Var etiketten hamnar: ovanför pricken, eller åt sidan när två prickar ligger nära varandra.
const PLACE = {
  above: 'bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2',
  below: 'top-[calc(100%+8px)] left-1/2 -translate-x-1/2',
  left: 'right-[calc(100%+8px)] top-1/2 -translate-y-1/2',
  right: 'left-[calc(100%+8px)] top-1/2 -translate-y-1/2',
}

function labelPlace(points: { t: number; v: number }[], i: number, pct: (s: number) => number): keyof typeof PLACE {
  const near = (j: number) => j >= 0 && j < points.length && Math.abs(pct(points[j].t) - pct(points[i].t)) < 14
  // Nära högerkanten finns ingen plats bredvid, då hamnar etiketten under.
  if (near(i - 1)) return pct(points[i].t) > 78 ? 'below' : 'right'
  if (near(i + 1)) return 'left'
  // Höga prickar får etiketten under sig, så att den inte går utanför kortet.
  return points[i].v > 80 ? 'below' : 'above'
}

const W = 1000
const H = 200
const PAD = 14

/**
 * Hur chansen rör sig signal för signal. Startar lågt, varje signal flyttar
 * den med sin vikt och sista signalen landar på samtalets poäng.
 */
export function curvePoints(signals: Analysis['signals'], score: number) {
  const base = Math.min(20, score)
  const ordered = signals.map((s, i) => ({ ...s, n: i + 1, t: toSeconds(s.timestamp) })).sort((a, b) => a.t - b.t)
  let cum = 0
  const cums = ordered.map((s) => (cum += WEIGHT[s.type] ?? 1))
  const valueAt = (c: number) => (cum > 0 ? base + ((score - base) * c) / cum : score)
  let prev = base
  const points = ordered.map((s, i) => {
    const v = Math.round(Math.max(2, Math.min(98, valueAt(cums[i]))))
    const delta = v - prev
    prev = v
    return { ...s, v, delta }
  })
  return { base, points }
}

/**
 * Chansen till affär genom samtalet. Varje numrerad prick är något kunden
 * sa; etiketten visar hur mycket det flyttade chansen. Under kurvan syns vem
 * som pratade.
 */
export function CallTimeline({
  turns,
  duration,
  seller,
  signals,
  score,
  uid = 'c',
}: {
  /** Gör SVG-id:n unika, så att flera kurvor kan finnas i samma dokument. */
  uid?: string
  turns: Turn[]
  duration: number
  seller: string | undefined
  signals: Analysis['signals']
  score: number
}) {
  const total = Math.max(duration, ...turns.map((t) => t.end), 1)
  const pct = (s: number) => Math.min(100, (s / total) * 100)
  const { base, points } = curvePoints(signals, score)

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
    <div className="grid grid-cols-[64px_1fr] gap-x-3 pr-10">
      <div className="relative my-8 flex items-end" style={{ height: 200 }}>
        <span
          className="absolute right-0 -translate-y-1/2 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10.5px] whitespace-nowrap text-white/70"
          style={{ top: `${(y(base) / H) * 100}%` }}
        >
          {base} %
        </span>
      </div>
      <div className="relative my-8">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="draw block h-[200px] w-full" aria-hidden>
          <defs>
            <linearGradient id={`curve-line-${uid}`} x1="0" x2="1">
              <stop offset="0" stopColor="#ffffff" stopOpacity=".35" />
              <stop offset="1" stopColor="#e9d8a6" />
            </linearGradient>
            <linearGradient id={`curve-fill-${uid}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#b9b4ff" stopOpacity=".22" />
              <stop offset="1" stopColor="#b9b4ff" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[25, 50, 75].map((g) => (
            <line
              key={g}
              x1="0"
              x2={W}
              y1={y(g)}
              y2={y(g)}
              stroke="#fff"
              strokeOpacity=".09"
              strokeDasharray="3 5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path d={area} fill={`url(#curve-fill-${uid})`} />
          <path
            d={d}
            fill="none"
            stroke={`url(#curve-line-${uid})`}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            style={{ filter: 'drop-shadow(0 0 6px rgb(233 216 166 / .6))' }}
          />
          <path
            d={d}
            fill="none"
            stroke="#fff"
            strokeWidth="3"
            pathLength={1}
            className="comet"
            style={{ filter: 'drop-shadow(0 0 6px #fff)' }}
          />
        </svg>
        {[0, 25, 50, 75, 100].map((g) => (
          <span
            key={g}
            className="absolute -right-1 translate-x-full -translate-y-1/2 pl-2 font-mono text-[10px] text-white/35"
            style={{ top: `${(y(g) / H) * 100}%` }}
          >
            {g} %
          </span>
        ))}
        {points.map((p, i) => {
          const place = labelPlace(points, i, pct)
          return (
            <span
              key={p.n}
              className="rise absolute -translate-x-1/2 -translate-y-1/2"
              style={
                { left: `${pct(p.t)}%`, top: `${(y(p.v) / H) * 100}%`, '--delay': `${0.4 + p.n * 0.15}s` } as React.CSSProperties
              }
              title={`${SIGNAL_LABELS[p.type] ?? p.type} vid ${p.timestamp}`}
            >
              <span
                className="flex size-[22px] items-center justify-center rounded-full font-mono text-[10.5px] text-white ring-4 ring-[#0b0c10] shadow-[0_0_16px_currentColor]"
                style={{ background: SIGNAL_COLORS[p.type] }}
              >
                {p.n}
              </span>
              {/* Vad som hände här, och hur mycket chansen flyttades. Varannan etikett under, så de inte krockar. */}
              <span
                className={`absolute rounded-full bg-[#0b0c10]/90 px-2 py-0.5 font-mono text-[10.5px] whitespace-nowrap shadow-[inset_0_0_0_1px_rgb(255_255_255/.12)] backdrop-blur ${PLACE[place]}`}
              >
                <span style={{ color: SIGNAL_COLORS[p.type] }}>{SIGNAL_LABELS[p.type] ?? p.type}</span>
                {p.delta !== 0 && (
                  <span className={p.delta > 0 ? 'text-ok' : 'text-bad'}>
                    {' '}
                    {p.delta > 0 ? '+' : '−'}
                    {Math.abs(p.delta)}
                  </span>
                )}
                <span className="text-white/40"> → {p.v} %</span>
              </span>
            </span>
          )
        })}
      </div>

      <div className="col-span-2 mt-4 space-y-1.5">
        {[true, false].map((isSeller) => (
          <div key={String(isSeller)} className="grid grid-cols-[64px_1fr] items-center gap-3">
            <span className="flex items-center gap-1.5 text-[11px] text-white/50">
              <i className={`size-1.5 rounded-full ${isSeller ? 'bg-white' : 'bg-[#b9b4ff]'}`} />
              {isSeller ? 'Säljare' : 'Kund'}
            </span>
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
      <div className="col-span-2 mt-2 grid grid-cols-[64px_1fr] gap-3 font-mono text-[10.5px] text-white/35">
        <span />
        <span className="flex justify-between">
          <span>00:00</span>
          <span>{formatTime(total)}</span>
        </span>
      </div>
    </div>
  )
}
