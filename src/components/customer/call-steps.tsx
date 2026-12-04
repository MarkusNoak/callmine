import Link from 'next/link'
import { Pill, SignalTag } from '@/components/ui/tag'
import { callSteps, shortOutcome, strongestSignal, type Customer } from '@/lib/customers'
import { formatDate, formatMoney, formatTime, LEAD_STATUS_LABELS, SIGNAL_LABELS } from '@/lib/utils'
import { signalColor } from './customer-timeline'

/** Samtal för samtal, äldst först, med vad som ändrats sedan förra samtalet. */
export function CallSteps({ customer }: { customer: Customer }) {
  const steps = callSteps(customer)
  return (
    <ol className="cust-steps">
      {steps.map(({ call, n, delta, newSignals, goneSignals, statusChange }) => {
        const top = strongestSignal(call.analysis?.signals)
        const changes = [
          delta != null && delta !== 0 && (
            <span key="d" className={delta > 0 ? 'text-ok' : 'text-bad'}>
              Chansen {delta > 0 ? '+' : '−'}
              {Math.abs(delta)}
            </span>
          ),
          delta === 0 && <span key="d0">Chansen oförändrad</span>,
          n > 1 && newSignals.length > 0 && <span key="n">Nytt: {newSignals.map((t) => SIGNAL_LABELS[t] ?? t).join(', ')}</span>,
          goneSignals.length > 0 && (
            <span key="g" className="text-white/45">
              Borta: {goneSignals.map((t) => SIGNAL_LABELS[t] ?? t).join(', ')}
            </span>
          ),
          statusChange && <span key="s">Status: {LEAD_STATUS_LABELS[statusChange]}</span>,
        ].filter(Boolean)
        return (
          <li key={call.id} className="cust-step" style={{ '--c': signalColor(top?.type) } as React.CSSProperties}>
            <span className="moment relative z-[1] size-8 font-mono text-[12px]">{n}</span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="text-[14px] text-ink">
                  {formatDate(call.created_at)}
                  <span className="text-muted">
                    {[call.seller_name, call.duration_seconds != null && formatTime(call.duration_seconds)].filter(Boolean).map((s) => ` · ${s}`)}
                  </span>
                </p>
                <p className="font-mono text-[13px] tabular-nums">
                  <span className="text-ink">{call.score ?? '–'} %</span>
                  <span className="ml-2 text-faint">{shortOutcome(call)}</span>
                </p>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {[...new Set(call.analysis?.signals.map((s) => s.type))].map((t) => (
                  <SignalTag key={t} type={t} chip />
                ))}
                {call.lead_status === 'won' && <Pill tone="ok">Affär{call.deal_value ? ` · ${formatMoney(call.deal_value)}` : ''}</Pill>}
                {call.lead_status === 'lost' && <Pill tone="bad">Ingen affär</Pill>}
                {call.is_lead && call.lead_status !== 'won' && call.lead_status !== 'lost' && call.deal_value ? (
                  <Pill tone="muted">Öppet · {formatMoney(call.deal_value)}</Pill>
                ) : null}
              </div>
              {top ? (
                <blockquote className="cust-quote mt-3">”{top.quote}”</blockquote>
              ) : (
                call.analysis?.summary && <p className="mt-3 text-[13px] leading-relaxed text-muted">{call.analysis.summary}</p>
              )}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-muted">
                  {n === 1 ? <span className="text-faint">Första samtalet</span> : changes.length ? changes : <span>Inget nytt sedan förra samtalet</span>}
                </p>
                <Link href={`/calls/${call.id}`} className="text-[12.5px] text-muted transition-colors hover:text-ink">
                  Öppna samtalet →
                </Link>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
