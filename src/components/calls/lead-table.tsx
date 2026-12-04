import Link from 'next/link'
import { formatMoney, LEAD_STATUS_LABELS } from '@/lib/utils'
import type { CallRow } from '@/types'
import { Avatar } from '../ui/mark'
import { Score } from '../ui/score'
import { SignalTag } from '../ui/tag'
import { Spark } from './spark'
import { SIGNAL_COLORS } from '@/lib/utils'

export const customerOf = (c: CallRow) => c.analysis?.customer_name || c.analysis?.company || c.file_name

/** Ringlistan: en rad per lead, bäst först. */
export function LeadTable({ calls, showStatus = false }: { calls: CallRow[]; showStatus?: boolean }) {
  return (
    <ul className="@container">
      {calls.map((call) => {
        const first = call.analysis?.signals[0]?.type
        return (
          <li
            key={call.id}
            data-lead-row
            data-lead-href={`/calls/${call.id}`}
            className="group relative border-t border-line transition-colors hover:bg-white/[0.03]"
          >
            {/* Signalens färg som en glödande kant när raden hålls över. */}
            <i
              className="absolute inset-y-2 left-0 w-[2px] rounded-full opacity-0 transition-opacity group-hover:opacity-100"
              style={{ background: SIGNAL_COLORS[first ?? ''], boxShadow: `0 0 12px ${SIGNAL_COLORS[first ?? '']}` }}
            />
            <div className="grid grid-cols-[1fr_40px_72px] items-center gap-3 px-6 py-3.5 text-[13.5px] sm:grid-cols-[1fr_120px_110px_40px_72px] @3xl:grid-cols-[1fr_120px_130px_110px_40px_72px]">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={customerOf(call)} className="hidden size-8 text-[11px] sm:inline-flex" />
                <div className="min-w-0">
                  <Link href={`/calls/${call.id}`} className="block truncate after:absolute after:inset-0">
                    {customerOf(call)}
                  </Link>
                  <span className="block truncate text-xs text-muted">
                    {[call.analysis?.customer_name && call.analysis?.company, call.seller_name].filter(Boolean).join(' · ') ||
                      ' '}
                  </span>
                </div>
              </div>
              <span className="hidden sm:block">{first && <SignalTag type={first} />}</span>
              <span className="hidden @3xl:block">
                {call.analysis && (
                  <Spark signals={call.analysis.signals} score={call.score ?? 0} duration={call.duration_seconds ?? 0} />
                )}
              </span>
              <span className="hidden text-right tabular-nums sm:block">
                {call.deal_value ? formatMoney(call.deal_value) : '–'}
              </span>
              <span className="justify-self-end">
                <Score value={call.score} />
              </span>
              <span className="relative z-10 flex justify-end">
                {showStatus && call.lead_status !== 'new' ? (
                  <span className="text-xs text-muted">{LEAD_STATUS_LABELS[call.lead_status]}</span>
                ) : call.customer_phone ? (
                  <a href={`tel:${call.customer_phone.replace(/\s/g, '')}`} className="btn w-full">
                    Ring
                  </a>
                ) : (
                  <Link href={`/calls/${call.id}`} className="btn btn-ghost w-full">
                    Öppna
                  </Link>
                )}
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
