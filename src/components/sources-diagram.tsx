import { Icon } from './ui/icons'
import { Mark } from './ui/mark'

type Node = { icon: Parameters<typeof Icon>[0]['name']; kind: string; text: string }

const IN: Node[] = [
  { icon: 'phone', kind: 'Telefoni', text: 'Avslutade samtal med inspelning' },
  { icon: 'crm', kind: 'CRM', text: 'Kontakter, affärer och historik' },
  { icon: 'mail', kind: 'Mejl', text: 'Trådarna med kunden' },
  { icon: 'plug', kind: 'Uppladdning', text: 'Inspelningar som fil' },
]

const OUT: Node[] = [
  { icon: 'phone', kind: 'Ringlista', text: 'Bäst först, med öppningsreplik' },
  { icon: 'crm', kind: 'CRM', text: 'Samtalet loggat, affären skapad' },
  { icon: 'slack', kind: 'Slack', text: 'Ping till rätt säljare' },
  { icon: 'followup', kind: 'Mejl', text: 'Utkast att godkänna' },
]

const ROW = 60
const GAP = 10
const H = IN.length * (ROW + GAP) - GAP
const MID = H / 2
const ys = IN.map((_, i) => i * (ROW + GAP) + ROW / 2)

function Chip({ n, i, side }: { n: Node; i: number; side: 'in' | 'out' }) {
  return (
    <li
      className="rise flex items-center gap-3 rounded-2xl bg-white/[0.06] px-3.5 backdrop-blur-md shadow-[var(--shadow-chip)]"
      style={{ height: ROW, '--delay': `${(side === 'in' ? 0 : 0.6) + i * 0.08}s` } as React.CSSProperties}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-chip text-ink">
        <Icon name={n.icon} className="size-[14px]" />
      </span>
      <span className="min-w-0">
        <span className="block text-[11px] text-muted">{n.kind}</span>
        <span className="block truncate text-[13px]">{n.text}</span>
      </span>
    </li>
  )
}

function Curves({ dir }: { dir: 'in' | 'out' }) {
  return (
    <svg
      viewBox={`0 0 100 ${H}`}
      preserveAspectRatio="none"
      className="draw block w-full"
      style={{ height: H, animationDelay: dir === 'in' ? '0.2s' : '0.6s' }}
      aria-hidden
    >
      {ys.map((y, i) => (
        <path
          key={i}
          d={dir === 'in' ? `M0 ${y} C 55 ${y}, 45 ${MID}, 100 ${MID}` : `M0 ${MID} C 55 ${MID}, 45 ${y}, 100 ${y}`}
          fill="none"
          stroke="#fff"
          strokeOpacity=".22"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {ys.map((y, i) => (
        <path
          key={`c${i}`}
          d={dir === 'in' ? `M0 ${y} C 55 ${y}, 45 ${MID}, 100 ${MID}` : `M0 ${MID} C 55 ${MID}, 45 ${y}, 100 ${y}`}
          fill="none"
          stroke="#e9d8a6"
          strokeWidth="2.5"
          pathLength={1}
          className="comet"
          style={{ '--delay': `${(dir === 'in' ? 0 : 1.4) + i * 0.35}s` } as React.CSSProperties}
        />
      ))}
    </svg>
  )
}

/** Vad som går in i Callmine och vad som kommer ut, som en karta. */
export function SourcesDiagram() {
  return (
    <section className="stage px-5 py-10 sm:px-10 sm:py-14">
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,250px)_1fr_auto_1fr_minmax(0,250px)] lg:gap-0">
        <div>
          <p className="micro mb-3 h-4">In</p>
          <ul className="flex flex-col" style={{ gap: GAP }}>
            {IN.map((n, i) => (
              <Chip key={n.kind} n={n} i={i} side="in" />
            ))}
          </ul>
        </div>
        <div className="hidden pt-7 lg:block">
          <Curves dir="in" />
        </div>
        <div className="flex flex-col items-center justify-center lg:pt-7" style={{ minHeight: H }}>
          <span className="relative">
            <span className="ping-ring absolute inset-0 rounded-[22px] border border-gold/40" />
            <span className="ping-ring absolute inset-0 rounded-[22px] border border-gold/30" style={{ animationDelay: '1.4s' }} />
            <span className="relative block rounded-[22px] bg-white/[0.06] p-3 shadow-[var(--shadow-card),0_0_50px_-6px_rgb(233_216_166/.35)]">
              <Mark className="size-12" />
            </span>
          </span>
          <span className="mt-2 text-[11px] text-muted">Analys och agenter</span>
        </div>
        <div className="hidden pt-7 lg:block">
          <Curves dir="out" />
        </div>
        <div>
          <p className="micro mb-3 h-4">Ut</p>
          <ul className="flex flex-col" style={{ gap: GAP }}>
            {OUT.map((n, i) => (
              <Chip key={n.kind + n.text} n={n} i={i} side="out" />
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
