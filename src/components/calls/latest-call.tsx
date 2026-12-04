import Link from 'next/link'
import { formatClock, formatTime, STATUS_LABELS } from '@/lib/utils'
import type { CallRow } from '@/types'
import { SignalTag } from '../ui/tag'
import { customerOf } from './lead-table'

/**
 * Det senaste samtalet: pågående analys överst, annars det senast analyserade
 * med kundens starkaste citat. Telness ger inte ljudet live, så det här visar
 * samtalen så fort de är klara.
 */
export function LatestCall({ processing, latest }: { processing: CallRow[]; latest: CallRow | undefined }) {
  const a = latest?.analysis
  const quote = a?.signals.find((s) => s.type === 'buying_signal') ?? a?.signals[0]
  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-2 font-medium">
          <i className={`size-[7px] rounded-full ${processing.length ? 'animate-pulse bg-accent' : 'bg-buy'}`} />
          {processing.length
            ? `${processing.length} ${processing.length === 1 ? 'samtal analyseras' : 'samtal analyseras'}`
            : 'Senaste samtalet'}
        </span>
        {latest && <span className="font-mono text-muted">{formatClock(latest.created_at)}</span>}
      </div>

      {processing.length > 0 && (
        <ul className="space-y-1.5 text-[13px]">
          {processing.slice(0, 3).map((c) => (
            <li key={c.id} className="flex justify-between gap-3 rounded-xl bg-[#f7f8fb] px-3 py-2">
              <span className="truncate">{c.seller_name ? `${c.seller_name} · ` : ''}{c.file_name}</span>
              <span className="whitespace-nowrap text-muted">{STATUS_LABELS[c.status]}</span>
            </li>
          ))}
        </ul>
      )}

      {latest && a ? (
        <Link href={`/calls/${latest.id}`} className="-m-2 flex flex-1 flex-col gap-4 rounded-2xl p-2 hover:bg-[#f7f8ff]">
          <div className="flex items-center justify-between gap-3">
            <div className="text-[13px]">
              <span className="block text-[11px] text-muted">Säljare</span>
              {latest.seller_name ?? 'Okänd'}
            </div>
            <div className="text-center">
              <b className="block text-[44px] leading-none font-light tracking-[-0.05em] text-accent">{latest.score}</b>
              <span className="text-[11px] text-muted">sannolikhet</span>
            </div>
            <div className="text-right text-[13px]">
              <span className="block text-[11px] text-muted">Kund</span>
              {customerOf(latest)}
            </div>
          </div>
          {quote && (
            <p className="text-[15px] leading-snug tracking-[-0.01em]">
              <span className="mb-1 block text-[11px] text-muted">
                {a.customer_name ?? 'Kunden'} · {quote.timestamp}
                {latest.duration_seconds ? ` av ${formatTime(latest.duration_seconds)}` : ''}
              </span>
              ”{quote.quote}”
            </p>
          )}
          <div className="mt-auto flex flex-wrap gap-1.5">
            {[...new Set(a.signals.map((s) => s.type))].map((t) => (
              <SignalTag key={t} type={t} chip />
            ))}
          </div>
        </Link>
      ) : (
        !processing.length && (
          <p className="text-sm text-muted">
            Inga analyserade samtal än. Koppla telefonin under Integrationer eller ladda upp inspelningar.
          </p>
        )
      )}
    </div>
  )
}
