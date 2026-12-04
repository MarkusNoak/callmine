import Link from 'next/link'
import { formatMoney, formatTime, SIGNAL_LABELS } from '@/lib/utils'
import type { CallRow } from '@/types'
import { customerOf } from '../calls/lead-table'
import { Avatar, Mark } from '../ui/mark'
import { confidence, Score } from '../ui/score'

type Target = { name: string; note: string; tags: string[]; ai?: boolean }

/**
 * Ett lead på väg till rätt person: Callmine hittade möjligheten i samtalet,
 * kortet säger varför, och linjen visar vem den gick till.
 */
export function OpportunityRoute({ call, others }: { call: CallRow; others: Target[] }) {
  const a = call.analysis!
  const signals = [...new Set(a.signals.map((s) => s.type))]
  const targets: Target[] = [
    {
      name: call.seller_name ?? 'Säljare',
      note: call.customer_phone ? 'Ring tillbaka idag' : 'Följ upp idag',
      tags: [signals[0] ? SIGNAL_LABELS[signals[0]] : 'Lead', ...(call.deal_value ? [formatMoney(call.deal_value)] : [])],
    },
    ...others.slice(0, 2),
  ]
  // Kortens mitt i y-led, i samma skala som SVG:n (72 px kort, 12 px mellanrum).
  const centers = targets.map((_, i) => 36 + i * 84)
  const height = targets.length * 84 - 12
  const from = height / 2

  return (
    <div className="stage px-5 py-10 sm:px-10 sm:py-14">
      <div className="flex flex-col items-stretch gap-6 lg:flex-row lg:items-center lg:gap-0">
        <span className="hidden shrink-0 lg:block">
          <Mark className="size-12" />
        </span>
        <svg viewBox="0 0 60 12" className="hidden w-10 shrink-0 lg:block" aria-hidden>
          <line x1="2" y1="6" x2="58" y2="6" stroke="#0b0b0c" strokeOpacity=".25" strokeDasharray="2 4" />
        </svg>

        <Link
          href={`/calls/${call.id}`}
          className="rise card block w-full shrink-0 p-5 transition-transform hover:-translate-y-0.5 lg:w-[380px]"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="micro">
                Möjlighet <span className="ml-1 normal-case tracking-normal text-faint">{confidence(call.score)}</span>
              </p>
              <p className="mt-1.5 text-[20px] tracking-[-0.02em]">{customerOf(call)}</p>
            </div>
            <Score value={call.score} />
          </div>
          <ul className="mt-4 space-y-1 border-t border-line pt-4 text-[13.5px] leading-snug text-[#3a3a3e]">
            {a.signals.slice(0, 4).map((s, i) => (
              <li key={i}>{s.explanation}</li>
            ))}
            {call.deal_value ? (
              <li className="pt-1 text-muted">
                {a.company ?? customerOf(call)}, värt ungefär {formatMoney(call.deal_value)}
              </li>
            ) : null}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {signals.map((t) => (
              <span key={t} className="tag">
                {SIGNAL_LABELS[t] ?? t}
              </span>
            ))}
            {call.duration_seconds ? (
              <span className="tag tag-soft">▷ Hör ögonblicket · {a.signals[0]?.timestamp ?? formatTime(0)}</span>
            ) : null}
          </div>
        </Link>

        <svg
          viewBox={`0 0 120 ${height}`}
          className="draw hidden shrink-0 lg:block"
          style={{ width: 120, height }}
          aria-hidden
        >
          {centers.map((y, i) => (
            <path
              key={i}
              d={`M0 ${from} C 60 ${from}, 60 ${y}, 120 ${y}`}
              fill="none"
              stroke="#0b0b0c"
              strokeOpacity={i === 0 ? 0.9 : 0.15}
              strokeWidth={i === 0 ? 1.4 : 1}
             
            />
          ))}
          <circle cx="0" cy={from} r="3" fill="#0b0b0c" />
        </svg>

        <ul className="flex w-full flex-col gap-3 lg:w-[260px]">
          {targets.map((t, i) => (
            <li
              key={t.name}
              className={`rise flex h-[72px] items-center gap-3 rounded-2xl px-4 ${
                i === 0 ? 'bg-white shadow-[var(--shadow-card)]' : 'bg-white/45 text-muted'
              }`}
              style={{ '--delay': `${0.5 + i * 0.12}s` } as React.CSSProperties}
            >
              {t.ai ? (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-white">
                  <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
                    <path d="M3 6v4M6 4v8M9 5v6M12 7v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
              ) : (
                <Avatar name={t.name} className="size-8 text-[11px]" />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={`truncate text-[14px] ${i === 0 ? 'text-ink' : ''}`}>{t.name}</span>
                  <span className="text-[11px] text-faint">{t.note}</span>
                </div>
                <div className="mt-1 flex gap-1">
                  {t.tags.map((tag) => (
                    <span key={tag} className={i === 0 ? 'tag px-2 py-px text-[10.5px]' : 'text-[11px] text-faint'}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
