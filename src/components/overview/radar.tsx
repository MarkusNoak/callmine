import Link from 'next/link'
import type { CallRow } from '@/types'
import { customerOf } from '../calls/lead-table'
import { Mark } from '../ui/mark'

const SIZE = 300
const C = SIZE / 2
const RINGS = [46, 82, 118, 144]

/**
 * Radarn: Callmine i mitten lyssnar, och varje öppet lead syns som en punkt.
 * Ju högre poäng, desto närmare mitten. Ringen runt om visar slingan
 * lyssna, hitta, stäng.
 */
export function Radar({ leads }: { leads: CallRow[] }) {
  const blips = leads.slice(0, 7).map((c, i) => {
    const angle = (-70 + i * 137.5) * (Math.PI / 180)
    const r = 50 + (1 - (c.score ?? 0) / 100) * 200
    return { c, x: C + Math.cos(angle) * Math.min(r, 138), y: C + Math.sin(angle) * Math.min(r, 138) }
  })
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]" aria-label="Radar över öppna leads">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full" aria-hidden>
        {RINGS.map((r, i) => (
          <circle
            key={r}
            cx={C}
            cy={C}
            r={r}
            fill="none"
            stroke="#0b0b0c"
            strokeOpacity={i === RINGS.length - 1 ? 0.16 : 0.07}
            strokeDasharray={i === 1 ? '2 5' : undefined}
          />
        ))}
        <line x1={C} y1={C - 150} x2={C} y2={C + 150} stroke="#0b0b0c" strokeOpacity=".05" />
        <line x1={C - 150} y1={C} x2={C + 150} y2={C} stroke="#0b0b0c" strokeOpacity=".05" />
        <g className="spin-slow" style={{ transformOrigin: 'center', transformBox: 'fill-box' }}>
          {Array.from({ length: 90 }, (_, i) => {
            const a = (i * 4 * Math.PI) / 180
            const long = i % 15 === 0
            const r1 = 144
            const r2 = long ? 135 : 140
            return (
              <line
                key={i}
                x1={C + Math.cos(a) * r1}
                y1={C + Math.sin(a) * r1}
                x2={C + Math.cos(a) * r2}
                y2={C + Math.sin(a) * r2}
                stroke="#0b0b0c"
                strokeOpacity={long ? 0.35 : 0.14}
              />
            )
          })}
        </g>
      </svg>

      <div className="sweep absolute inset-[4%] rounded-full" aria-hidden />

      {/* Guldpunkten som går varvet runt: lyssna, hitta, stäng. */}
      <div className="spin absolute inset-[2%]" aria-hidden>
        <span className="absolute top-0 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold shadow-[0_0_12px_3px_rgb(201_162_58/.6)]" />
      </div>
      {[
        { t: 'Lyssna', cls: 'top-[-6px] left-1/2 -translate-x-1/2 -translate-y-full' },
        { t: 'Hitta', cls: 'right-[2%] bottom-[14%] translate-x-full' },
        { t: 'Stäng', cls: 'left-[2%] bottom-[14%] -translate-x-full' },
      ].map((l) => (
        <span key={l.t} className={`micro absolute px-1 text-[9.5px] ${l.cls}`}>
          {l.t}
        </span>
      ))}

      {blips.map(({ c, x, y }, i) => (
        <Link
          key={c.id}
          href={`/calls/${c.id}`}
          title={`${customerOf(c)} · ${c.score}`}
          className="group absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${(x / SIZE) * 100}%`, top: `${(y / SIZE) * 100}%` }}
        >
          <span className="ping-ring absolute inset-[-6px] rounded-full border border-ink/30" style={{ animationDelay: `${i * 0.4}s` }} />
          <span className="block size-2.5 rounded-full bg-ink ring-4 ring-white transition-transform group-hover:scale-150" />
          {i === 0 && (
            <span className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-ink px-2 py-0.5 font-mono text-[10px] whitespace-nowrap text-white ${x > C ? 'right-4' : 'left-4'}`}
            >
              {customerOf(c)} · {c.score}
            </span>
          )}
        </Link>
      ))}

      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        <span className="ping-ring absolute inset-0 rounded-[14px] border border-ink/40" />
        <span className="ping-ring absolute inset-0 rounded-[14px] border border-ink/30" style={{ animationDelay: '1.4s' }} />
        <span className="relative block rounded-[16px] bg-white p-1.5 shadow-[var(--shadow-card)]">
          <Mark className="size-10" />
        </span>
      </div>
    </div>
  )
}
