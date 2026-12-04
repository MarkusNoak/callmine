import Link from 'next/link'
import type { Gap } from '@/lib/automations/gaps'
import { formatMoney } from '@/lib/utils'
import { FixButton } from './fix-button'

export const GAP_ACCENT: Record<string, string> = {
  quote_promised: '#e9d8a6',
  followup_pending: '#b9b4ff',
  untouched: '#fbbf24',
  churn: '#f0a07a',
  meeting_promised: '#a3e635',
  signal: '#34d399',
}

const age = (h: number) => (h < 24 ? `${h}h` : `${Math.round(h / 24)}d`)

// Hur länge en lucka får ligga innan den räknas som tappad, i timmar.
const LIMIT: Record<string, number> = { quote_promised: 8, followup_pending: 24, untouched: 48, churn: 24, meeting_promised: 24 }

/** En tunn båge som fylls ju längre luckan legat. Full båge: nu är det bråttom. */
function Urgency({ hours, limit, accent }: { hours: number; limit: number; accent: string }) {
  const r = 17
  const c = 2 * Math.PI * r
  const share = Math.min(hours / limit, 1)
  return (
    <span className="relative flex size-11 items-center justify-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r={r} fill="none" stroke="rgb(255 255 255 / .07)" strokeWidth="2" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          stroke={accent}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${c * share} ${c}`}
          className="gap-arc"
          style={{ filter: `drop-shadow(0 0 4px ${accent})`, '--len': c * share } as React.CSSProperties}
        />
      </svg>
      <span className="font-mono text-[11px] tabular-nums text-ink/85">{age(hours)}</span>
    </span>
  )
}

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
            <Urgency hours={g.hours} limit={LIMIT[g.kind] ?? 24} accent={accent} />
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
            <FixButton kind={g.kind} callId={g.callId} title={g.title} label={g.fix} customer={g.customer} />
          </li>
        )
      })}
    </ul>
  )
}
