import Link from 'next/link'
import { customerOf } from './lead-table'
import { formatMoney, SIGNAL_COLORS } from '@/lib/utils'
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
const DUST = Array.from({ length: 36 }, (_, i) => ({
  x: seeded(`d${i}`, 1) * 100,
  y: seeded(`d${i}`, 2) * 100,
  o: 0.05 + seeded(`d${i}`, 3) * 0.12,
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

  // Vinklarna sprids jämnt runt kartan, så att affärerna aldrig klumpar ihop sig.
  // Toppen hålls fri, där står ringarnas namn.
  const GAP = 1.3
  const top = (Math.PI * 3) / 2
  const spread = (list: CallRow[]) =>
    new Map(
      [...list]
        .sort((x, y) => seeded(x.id) - seeded(y.id))
        .map((c, i) => [c.id, top + GAP / 2 + ((i + 0.5) * (Math.PI * 2 - GAP)) / list.length]),
    )
  const angles = new Map([...spread(open), ...spread(won)])

  const stars = leads.map((c) => {
    const score = (c.score ?? 0) / 100
    const isWon = c.lead_status === 'won'
    // Kontaktade affärer har kommit en bit närmare mitten.
    const dist = isWon ? 0.2 : Math.min(0.92, 0.22 + (1 - score) * 0.85 - (c.lead_status === 'contacted' ? 0.1 : 0))
    const angle = angles.get(c.id) ?? 0
    const x = 50 + Math.cos(angle) * dist * 46
    return {
      c,
      x,
      y: 50 + Math.sin(angle) * dist * 46,
      halo: 18 + Math.sqrt((c.deal_value ?? 0) / max) * 40,
      color: isWon ? '#e9d8a6' : (SIGNAL_COLORS[c.analysis?.signals[0]?.type ?? ''] ?? '#e9d8a6'),
      glow: 0.4 + score * 0.6,
      left: x > 50,
      angle,
      dist,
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
                className={`starmap-ring absolute rounded-full${ring.r > 0.8 ? " starmap-outer" : ""}`}
                style={{ inset: `${50 - ring.r * 46}%` }}
                aria-hidden
              >
                <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0d0d10] px-2 font-mono text-[9.5px] tracking-[0.12em] whitespace-nowrap text-faint uppercase">
                  {ring.label}
                </span>
              </span>
            ))}
            {/* Tunna ekrar från mitten till varje affär, som på ett navigationskort. */}
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
              {stars.map((s) => (
                <line
                  key={s.c.id}
                  x1="50"
                  y1="50"
                  x2={s.x}
                  y2={s.y}
                  stroke={s.color}
                  strokeOpacity={0.12 + s.glow * 0.18}
                  strokeWidth="0.15"
                  className="starmap-spoke"
                />
              ))}
            </svg>
            <span className="starmap-core absolute top-1/2 left-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full">
              <span className="font-mono text-[9.5px] tracking-[0.12em] text-gold-soft uppercase">Avslut</span>
              <span className="text-[12px] text-ink">{won.length}</span>
            </span>
            {stars.map((s) => (
              <Link
                key={s.c.id}
                href={`/calls/${s.c.id}`}
                className="star group absolute"
                style={
                  {
                    left: `${s.x}%`,
                    top: `${s.y}%`,
                    '--c': s.color,
                    '--g': s.glow,
                    '--h': `${s.halo}px`,
                  } as React.CSSProperties
                }
                aria-label={`${customerOf(s.c)}, ${formatMoney(s.c.deal_value ?? 0)}, ${s.c.score} % chans`}
              >
                <i className="star-halo" />
                <i className="star-dot" />
                <span className={`star-label ${s.left ? 'star-label-r' : 'star-label-l'}${s.isWon ? ' star-label-hover' : ''}`}>
                  <span className="block text-[12px] text-ink/90">{customerOf(s.c)}</span>
                  <span className="block font-mono text-[10px] text-muted">
                    {formatMoney(s.c.deal_value ?? 0)} · {s.isWon ? 'Vunnen' : `${s.c.score} %`}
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
                <i className="size-2.5 rounded-full border border-white/50" />
                <i className="size-4 rounded-full border border-white/50" />
              </span>
              Större ring, större affär
            </li>
            <li className="flex items-center gap-3">
              <span className="flex w-10 items-center gap-1">
                <i className="size-1.5 rounded-full bg-white/40" />
                <i className="size-1.5 rounded-full bg-white shadow-[0_0_8px_2px_rgb(255_255_255/.7)]" />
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
