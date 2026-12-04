import Link from 'next/link'
import { formatClock, formatMoney, formatTime, SIGNAL_LABELS } from '@/lib/utils'
import type { CallRow } from '@/types'
import { customerOf } from '../calls/lead-table'
import { Avatar, Mark } from '../ui/mark'
import { confidence } from '../ui/score'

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
    <div className="aurora px-5 py-12 sm:px-10 sm:py-16">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-3 font-mono text-[10.5px] tracking-[0.12em] text-white/45 uppercase">
        <span>Signal upptäckt · {formatClock(call.created_at)}</span>
        <span>Dirigeras till säljare</span>
      </div>
      <div className="flex flex-col items-stretch gap-6 lg:flex-row lg:items-center lg:gap-0">
        <span className="relative hidden shrink-0 lg:block">
          <span className="ping-ring absolute inset-0 rounded-[14px] border border-white/40" />
          <span className="relative block rounded-[16px] bg-white/10 p-1.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/.15)]">
            <Mark className="size-11" />
          </span>
        </span>
        <svg viewBox="0 0 60 12" className="hidden w-12 shrink-0 lg:block" aria-hidden>
          <line x1="2" y1="6" x2="58" y2="6" stroke="#fff" strokeOpacity=".25" strokeDasharray="2 4" />
          <line x1="2" y1="6" x2="58" y2="6" stroke="#e9d8a6" strokeWidth="2" pathLength={1} className="comet" />
        </svg>

        <Link
          href={`/calls/${call.id}`}
          className="rise glass block w-full shrink-0 p-6 transition-transform hover:-translate-y-0.5 lg:w-[400px]"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10.5px] tracking-[0.12em] text-white/50 uppercase">
                Möjlighet <span className="ml-1 tracking-normal normal-case text-white/35">{confidence(call.score)}</span>
              </p>
              <p className="mt-2 text-[22px] tracking-[-0.02em] text-white">{customerOf(call)}</p>
            </div>
            <span className="rounded-full bg-emerald-400/15 px-2.5 py-0.5 font-mono text-[13px] text-emerald-300 shadow-[0_0_18px_rgb(52_211_153/.25)]">
              {call.score}
            </span>
          </div>
          <ul className="mt-5 space-y-1.5 border-t border-white/10 pt-5 text-[14px] leading-snug text-white/80">
            {a.signals.slice(0, 4).map((s, i) => (
              <li key={i}>{s.explanation}</li>
            ))}
            {call.deal_value ? (
              <li className="pt-1 text-white/45">
                {a.company ?? customerOf(call)}, värt ungefär {formatMoney(call.deal_value)}
              </li>
            ) : null}
          </ul>
          <div className="mt-5 flex flex-wrap items-center gap-1.5">
            {signals.map((t) => (
              <span key={t} className="tag bg-white/90 text-paper">
                {SIGNAL_LABELS[t] ?? t}
              </span>
            ))}
            {call.duration_seconds ? (
              <span className="tag bg-white/10 text-white/80">▷ Hör ögonblicket · {a.signals[0]?.timestamp ?? formatTime(0)}</span>
            ) : null}
          </div>
        </Link>

        <svg viewBox={`0 0 120 ${height}`} className="draw hidden shrink-0 lg:block" style={{ width: 120, height }} aria-hidden>
          {centers.map((y, i) => (
            <path
              key={i}
              d={`M0 ${from} C 60 ${from}, 60 ${y}, 120 ${y}`}
              fill="none"
              stroke="#fff"
              strokeOpacity={i === 0 ? 0.7 : 0.14}
              strokeWidth={i === 0 ? 1.4 : 1}
            />
          ))}
          <path
            d={`M0 ${from} C 60 ${from}, 60 ${centers[0]}, 120 ${centers[0]}`}
            fill="none"
            stroke="#e9d8a6"
            strokeWidth="2.5"
            pathLength={1}
            className="comet"
            style={{ filter: 'drop-shadow(0 0 4px #e9d8a6)' }}
          />
          <circle cx="0" cy={from} r="3" fill="#fff" />
        </svg>

        <ul className="flex w-full flex-col gap-3 lg:w-[270px]">
          {targets.map((t, i) => (
            <li
              key={t.name}
              className={`rise flex h-[72px] items-center gap-3 rounded-2xl px-4 ${
                i === 0 ? 'glass-lit text-white' : 'glass text-white/45'
              }`}
              style={{ '--delay': `${0.5 + i * 0.12}s` } as React.CSSProperties}
            >
              {t.ai ? (
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white">
                  <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden>
                    <path d="M3 6v4M6 4v8M9 5v6M12 7v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
              ) : (
                <Avatar name={t.name} className={`size-8 text-[11px] ${i === 0 ? 'bg-gold-soft text-paper' : 'bg-white/10 text-white/60'}`} />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[14px]">{t.name}</span>
                  <span className={`text-[11px] ${i === 0 ? 'text-white/60' : 'text-white/35'}`}>{t.note}</span>
                </div>
                <div className="mt-1 flex gap-1">
                  {t.tags.map((tag) => (
                    <span key={tag} className={i === 0 ? 'tag bg-white/90 px-2 py-px text-[10.5px] text-paper' : 'text-[11px] text-white/35'}>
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
