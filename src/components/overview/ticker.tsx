import { formatClock, formatMoney, SIGNAL_LABELS } from '@/lib/utils'
import type { CallRow } from '@/types'
import { customerOf } from '../calls/lead-table'

/** Löpande remsa med det som hittats i samtalen, som en telemetrilogg. */
export function Ticker({ calls }: { calls: CallRow[] }) {
  const items = calls
    .filter((c) => c.status === 'done' && c.analysis)
    .map((c) => {
      const s = c.analysis!.signals[0]
      return {
        id: c.id,
        at: formatClock(c.created_at),
        who: customerOf(c),
        what: s ? (SIGNAL_LABELS[s.type] ?? s.type) : 'Inget lead',
        value: c.is_lead && c.deal_value ? `+${formatMoney(c.deal_value)}` : '',
        risk: s?.type === 'churn_risk',
      }
    })
  if (items.length === 0) return null
  const row = (dup: boolean) =>
    items.map((it) => (
      <span key={(dup ? 'b' : 'a') + it.id} className="flex items-center gap-3 pr-10" aria-hidden={dup || undefined}>
        <span className="text-faint">{it.at}</span>
        <span className="text-ink">{it.who}</span>
        <span className={it.risk ? 'text-churn' : 'text-muted'}>{it.what}</span>
        {it.value && <span className="text-ok">{it.value}</span>}
        <span className="text-faint">/</span>
      </span>
    ))
  return (
    <div className="relative overflow-hidden border-t border-line py-3 font-mono text-[11px] tracking-[0.04em] uppercase [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <div className="marquee flex w-max">
        <div data-live-ticker className="flex">
          {row(false)}
        </div>
        <div data-live-ticker className="flex" aria-hidden>
          {row(true)}
        </div>
      </div>
    </div>
  )
}
