import { strongestSignal } from '@/lib/customers'
import type { CallRow } from '@/types'
import { signalColor } from './customer-timeline'

/**
 * Kundens chans samtal för samtal i miniatyr. Punkterna ligger efter datum,
 * så att täta och glesa perioder syns. Det markerade samtalet lyser.
 */
export function CustomerSpark({ calls, current, width = 96, height = 28 }: { calls: CallRow[]; current?: string; width?: number; height?: number }) {
  const times = calls.map((c) => new Date(c.created_at).getTime())
  const t0 = Math.min(...times)
  const span = Math.max(...times) - t0 || 1
  const x = (t: number) => (calls.length > 1 ? 4 + ((t - t0) / span) * (width - 8) : width / 2)
  const y = (v: number) => 4 + (1 - v / 100) * (height - 8)
  const pts = calls.map((c, i) => ({ id: c.id, x: x(times[i]), y: y(c.score ?? 0), color: signalColor(strongestSignal(c.analysis?.signals)?.type) }))
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="cust-spark overflow-visible" aria-hidden>
      <line x1="0" x2={width} y1={y(50)} y2={y(50)} stroke="#fff" strokeOpacity=".08" strokeDasharray="2 3" />
      <path d={d} fill="none" stroke="#e9d8a6" strokeOpacity=".7" strokeWidth="1.25" strokeLinejoin="round" />
      {pts.map((p) => (
        <circle
          key={p.id}
          cx={p.x}
          cy={p.y}
          r={p.id === current ? 3.2 : 2.2}
          fill={p.color}
          stroke={p.id === current ? '#fff' : 'none'}
          strokeWidth="1"
          style={{ filter: `drop-shadow(0 0 3px ${p.color})` }}
        />
      ))}
    </svg>
  )
}
