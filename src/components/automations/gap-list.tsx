import Link from 'next/link'
import type { Gap } from '@/lib/automations/gaps'
import { formatMoney } from '@/lib/utils'
import { FixButton } from './fix-button'

export const GAP_ACCENT: Record<string, string> = {
  quote_promised: '#e9d8a6',
  followup_pending: '#b9b4ff',
  untouched: '#fbbf24',
  churn: '#fb7185',
  meeting_promised: '#a3e635',
  signal: '#34d399',
}

const age = (h: number) => (h < 24 ? `${h} h` : `${Math.round(h / 24)} d`)

/** Luckorna som rader: vad som tappas, hur länge det legat och en knapp som täpper till. */
export function GapList({ gaps, limit }: { gaps: Gap[]; limit?: number }) {
  const shown = limit ? gaps.slice(0, limit) : gaps
  if (!shown.length) {
    return <p className="px-6 py-8 text-center text-[14px] text-muted">Inga luckor. Allt som kunderna bett om är gjort.</p>
  }
  return (
    <ul>
      {shown.map((g) => {
        const accent = GAP_ACCENT[g.kind] ?? '#e9d8a6'
        return (
          <li key={`${g.kind}${g.callId}`} className="group relative grid items-center gap-4 border-t border-line px-6 py-4 first:border-t-0 sm:grid-cols-[auto_1fr_auto_auto]">
            <span className="relative flex size-10 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${accent} 14%, transparent)` }}>
              <span className="absolute inset-0 animate-pulse rounded-xl" style={{ boxShadow: `inset 0 0 0 1px ${accent}55, 0 0 22px -6px ${accent}` }} />
              <span className="font-mono text-[11px]" style={{ color: accent }}>
                {age(g.hours)}
              </span>
            </span>
            <div className="min-w-0">
              <p className="text-[14.5px]">{g.title}</p>
              <p className="mt-0.5 truncate text-[12.5px] text-muted">
                <Link href={`/calls/${g.callId}`} className="text-ink/80 hover:text-ink">
                  {g.customer}
                </Link>
                {g.seller && ` · ${g.seller}`} · {g.detail}
              </p>
            </div>
            <span className="text-right text-[15px] tabular-nums">{g.value ? formatMoney(g.value) : '–'}</span>
            <FixButton kind={g.kind} callId={g.callId} title={g.title} label={g.fix} />
          </li>
        )
      })}
    </ul>
  )
}
