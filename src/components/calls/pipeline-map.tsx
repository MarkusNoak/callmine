import Link from 'next/link'
import { customerOf } from './lead-table'
import { formatMoney, SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'
import type { CallRow } from '@/types'

/** Ett tal mellan 0 och 1 som alltid blir samma för samma id, så att stjärnorna står still mellan besök. */
function seeded(id: string, salt = 0) {
  let h = 2166136261 ^ salt
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

const RINGS = [
  { r: 0.3, label: 'Nära avslut' },
  { r: 0.58, label: 'Varma' },
  { r: 0.86, label: 'Tidiga' },
]

// Bakgrundsstoft: små fasta prickar som ger djup.
const DUST = Array.from({ length: 70 }, (_, i) => ({
  x: seeded(`d${i}`, 1) * 100,
  y: seeded(`d${i}`, 2) * 100,
  o: 0.08 + seeded(`d${i}`, 3) * 0.25,
  s: seeded(`d${i}`, 4) > 0.85 ? 2 : 1,
}))

/**
 * Pipelinen som en stjärnkarta. Varje affär är en ljuspunkt: storleken är
 * värdet, ljusstyrkan chansen och avståndet till mitten hur nära avslut den är.
 * Vunna affärer har landat i mitten.
 */
export function PipelineMap({ calls }: { calls: CallRow[] }) {
  const leads = calls.filter((c) => c.status === 'done' && c.is_lead && c.lead_status !== 'lost' && c.lead_status !== 'dismissed')
  const max = Math.max(...leads.map((c) => c.deal_value ?? 0), 1)
  const open = leads.filter((c) => c.lead_status !== 'won')
  const won = leads.filter((c) => c.lead_status === 'won')
  const total = open.reduce((s, c) => s + (c.deal_value ?? 0), 0)

  const stars = leads.map((c) => {
    const score = (c.score ?? 0) / 100
    const isWon = c.lead_status === 'won'
    // Kontaktade affärer har kommit en bit närmare mitten.
    const dist = isWon
      ? 0.17 + seeded(c.id) * 0.03
      : Math.min(0.95, 0.18 + (1 - score) * 0.8 - (c.lead_status === 'contacted' ? 0.12 : 0))
    // Toppen av varje ring hålls fri, där står ringens namn.
    let angle = seeded(c.id, 7) * Math.PI * 2
    const top = (Math.PI * 3) / 2
    if (Math.abs(angle - top) < 0.6) angle = top + (angle < top ? -1.05 : 1.05)
    const size = 12 + Math.sqrt((c.deal_value ?? 0) / max) * 24
    const color = isWon ? '#e9d8a6' : (SIGNAL_COLORS[c.analysis?.signals[0]?.type ?? ''] ?? '#e9d8a6')
    return {
      c,
      x: 50 + Math.cos(angle) * dist * 46,
      y: 50 + Math.sin(angle) * dist * 46,
      size,
      color,
      glow: 0.35 + score * 0.65,
      delay: seeded(c.id, 9) * 4,
      isWon,
    }
  })

  return (
    <section className="card card-glow relative overflow-hidden p-0">
      <div className="grid lg:grid-cols-[1fr_340px]">
        <div className="relative py-4">
          <div className="starmap relative mx-auto aspect-square w-full max-w-[560px]" data-live-stars>
            {DUST.map((d, i) => (
              <i
                key={i}
                className="absolute rounded-full bg-white"
                style={{
                  left: `${d.x}%`,
                  top: `${d.y}%`,
                  width: d.s,
                  height: d.s,
                  opacity: d.o,
                }}
                aria-hidden
              />
            ))}
            {RINGS.map((ring) => (
              <span
                key={ring.label}
                className="starmap-ring absolute rounded-full"
                style={{ inset: `${50 - ring.r * 46}%` }}
                aria-hidden
              >
                <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0d0d10] px-2 font-mono text-[9.5px] tracking-[0.12em] whitespace-nowrap text-faint uppercase">
                  {ring.label}
                </span>
              </span>
            ))}
            <span className="starmap-sweep absolute inset-[10.4%] rounded-full" aria-hidden />
            <span className="starmap-core absolute top-1/2 left-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full">
              <span className="font-mono text-[9.5px] tracking-[0.12em] text-gold-soft uppercase">Avslut</span>
              <span className="text-[12px] text-ink">{won.length}</span>
            </span>
            {stars.map((s) => (
              <Link
                key={s.c.id}
                href={`/calls/${s.c.id}`}
                className="star group absolute -translate-x-1/2 -translate-y-1/2"
                style={
                  {
                    left: `${s.x}%`,
                    top: `${s.y}%`,
                    '--c': s.color,
                    '--g': s.glow,
                    '--s': `${s.size}px`,
                    '--delay': `${s.delay}s`,
                  } as React.CSSProperties
                }
                aria-label={`${customerOf(s.c)}, ${formatMoney(s.c.deal_value ?? 0)}, ${s.c.score} % chans`}
              >
                <i className="star-dot" />
                <span className="star-card pointer-events-none absolute bottom-full left-1/2 mb-3 w-max -translate-x-1/2 rounded-xl px-3 py-2 text-left">
                  <span className="block text-[13px] text-ink">{customerOf(s.c)}</span>
                  <span className="mt-0.5 block font-mono text-[10.5px] text-muted">
                    {formatMoney(s.c.deal_value ?? 0)} · {s.c.score} % ·{' '}
                    {s.isWon ? 'Vunnen' : (SIGNAL_LABELS[s.c.analysis?.signals[0]?.type ?? ''] ?? 'Lead')}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>

        <aside className="relative z-10 flex flex-col border-t border-line p-6 lg:border-t-0 lg:border-l">
          <p className="micro">Pipelinen som en karta</p>
          <h2 className="display mt-2 text-[26px] leading-tight">{open.length} affärer i rörelse</h2>
          <p className="mt-1 text-[22px] text-gold-soft tabular-nums">{formatMoney(total)}</p>
          <ul className="mt-5 grid gap-2.5 text-[12.5px] text-muted">
            <li className="flex items-center gap-3">
              <span className="flex w-10 items-center gap-1">
                <i className="size-1.5 rounded-full bg-white/70" />
                <i className="size-3 rounded-full bg-white/70" />
              </span>
              Större prick, större affär
            </li>
            <li className="flex items-center gap-3">
              <span className="flex w-10 items-center gap-1">
                <i className="size-2.5 rounded-full bg-white/25" />
                <i className="size-2.5 rounded-full bg-white shadow-[0_0_10px_white]" />
              </span>
              Starkare ljus, större chans
            </li>
            <li className="flex items-center gap-3">
              <span className="flex w-10 items-center">
                <i className="size-3 rounded-full shadow-[inset_0_0_0_1px_rgb(233_216_166/.6),0_0_10px_rgb(233_216_166/.6)]" />
              </span>
              Mitten är avslut, {won.length} {won.length === 1 ? 'vunnen' : 'vunna'}
            </li>
          </ul>
          <p className="micro mt-7">Närmast mitten</p>
          <ol className="mt-3 grid gap-1">
            {[...stars]
              .filter((s) => !s.isWon)
              .sort((x, y) => (y.c.score ?? 0) - (x.c.score ?? 0))
              .slice(0, 4)
              .map((s) => (
                <li key={s.c.id}>
                  <Link
                    href={`/calls/${s.c.id}`}
                    className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/[0.04]"
                  >
                    <i
                      className="size-2.5 shrink-0 rounded-full"
                      style={{
                        background: s.color,
                        boxShadow: `0 0 10px ${s.color}`,
                      }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[13.5px]">{customerOf(s.c)}</span>
                    <span className="font-mono text-[11px] text-muted">{s.c.score} %</span>
                    <span className="w-[86px] text-right text-[13px] tabular-nums">{formatMoney(s.c.deal_value ?? 0)}</span>
                  </Link>
                </li>
              ))}
          </ol>
        </aside>
      </div>
    </section>
  )
}
