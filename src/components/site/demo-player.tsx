import Link from 'next/link'
import { DemoMount } from './site-mount'
import { curvePoints, toSeconds } from '@/components/calls/call-timeline'
import type { Analysis } from '@/lib/analyze'
import { formatMoney, formatTime, SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'
import type { Turn } from '@/types'

export interface DemoCall {
  company: string
  customer: string
  seller: string
  sellerSpeaker: string
  duration: number
  value: number
  score: number
  turns: Turn[]
  signals: Analysis['signals']
  opener: string
  close: string
}

const AGENTS = ['Offertutkast klart', 'Uppföljningsmejl skrivet', 'Affären skapad i CRM', 'Säljaren pingad i Slack']
const W = 600
const H = 150
const R = 40
const C = 2 * Math.PI * R

/** Ett samtal som spelas upp medan Callmine analyserar det. Uppspelningen sköts av lib/demo-play.ts. */
export function DemoPlayer({ call }: { call: DemoCall }) {
  const { base, points } = curvePoints(call.signals, call.score)
  const y = (v: number) => H - (v / 100) * H
  // Varje signal hör till den replik som pågick, eller senast började, när den sades.
  const hits = new Map<number, Analysis['signals'][number]>()
  for (const s of call.signals) {
    const st = toSeconds(s.timestamp)
    let idx = -1
    call.turns.forEach((x, j) => {
      if (x.start <= st) idx = j
    })
    if (idx >= 0) hits.set(idx, s)
  }
  return (
    <div
      className="grid gap-6 lg:grid-cols-[1.25fr_1fr]"
      data-demo
      data-duration={call.duration}
      data-base={base}
      data-points={JSON.stringify(points.map((p) => ({ t: p.t, v: p.v })))}
    >
      <DemoMount />
      <section className="card instr overflow-hidden p-0">
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <div>
            <p className="micro">Samtal · {call.company}</p>
            <p className="mt-1 text-[14px] text-muted">
              {call.seller} ringer {call.customer}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[12px] text-muted tabular-nums" data-demo-time>
              00:00 / {formatTime(call.duration)}
            </span>
            <button className="btn" data-demo-play>
              Spela upp samtalet
            </button>
          </div>
        </div>
        <div className="relative h-1 bg-white/[0.05]">
          <i className="absolute inset-y-0 left-0 w-0 bg-gold-soft shadow-[0_0_12px_rgb(233_216_166/.8)]" data-demo-bar />
        </div>
        <ol className="demo-transcript h-[380px] space-y-3 overflow-y-auto px-6 py-5" data-demo-list>
          <li className="pt-28 text-center text-[14px] text-faint" data-demo-empty>
            Tryck på spela så börjar samtalet.
          </li>
          {call.turns.map((turn, i) => {
            const seller = turn.speaker === call.sellerSpeaker
            const hit = hits.get(i)
            return (
              <li key={i} className={`demo-line flex ${seller ? '' : 'justify-end'}`} data-t={turn.start} hidden>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[14px] leading-snug ${seller ? 'bg-white/[0.05]' : 'bg-violet/10'} ${hit ? 'demo-hit' : ''}`}
                  style={hit ? ({ '--c': SIGNAL_COLORS[hit.type] } as React.CSSProperties) : undefined}
                >
                  <span className="block font-mono text-[10px] tracking-[0.08em] text-faint uppercase">
                    {seller ? call.seller : call.customer} · {formatTime(turn.start)}
                  </span>
                  {turn.text}
                  {hit && (
                    <span className="mt-1.5 block font-mono text-[10.5px] tracking-[0.06em] uppercase" style={{ color: SIGNAL_COLORS[hit.type] }}>
                      {SIGNAL_LABELS[hit.type]} upptäckt
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      <aside className="space-y-6">
        <section className="card card-glow p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="micro">Chansen till affär</p>
              <p className="mt-2 text-[13px] text-muted" data-demo-found>
                Lyssnar…
              </p>
            </div>
            <span className="relative flex size-24 items-center justify-center">
              <svg viewBox="0 0 96 96" className="absolute inset-0 -rotate-90" aria-hidden>
                <circle cx="48" cy="48" r={R} fill="none" stroke="#fff" strokeOpacity=".08" strokeWidth="3" />
                <circle
                  cx="48"
                  cy="48"
                  r={R}
                  fill="none"
                  stroke="#e9d8a6"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={`${(base / 100) * C} ${C}`}
                  data-demo-ring
                  data-c={C}
                  className="demo-ring"
                  style={{ filter: 'drop-shadow(0 0 6px #e9d8a6)' }}
                />
              </svg>
              <span className="font-mono text-[24px] text-gold-soft tabular-nums" data-demo-score>
                {base}
              </span>
            </span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-5 h-[110px] w-full overflow-visible" preserveAspectRatio="none" aria-hidden>
            {[25, 50, 75].map((g) => (
              <line key={g} x1="0" x2={W} y1={y(g)} y2={y(g)} stroke="#fff" strokeOpacity=".06" strokeDasharray="2 6" />
            ))}
            <path
              d={`M0 ${y(base)}`}
              fill="none"
              stroke="#e9d8a6"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              style={{ filter: 'drop-shadow(0 0 6px #e9d8a6)' }}
              data-demo-path
            />
          </svg>
          <div className="mt-3 flex flex-wrap gap-2" aria-hidden>
            {points.map((p) => (
              <span key={p.n} className="tag" style={{ color: SIGNAL_COLORS[p.type] }} data-demo-dot hidden>
                {SIGNAL_LABELS[p.type]} → {p.v} %
              </span>
            ))}
          </div>
        </section>

        <section className="demo-result card p-6" data-demo-result data-state="waiting">
          <p className="micro">
            <span className="demo-wait">Resultatet kommer när samtalet är slut</span>
            <span className="demo-done">Möjlighet hittad</span>
          </p>
          <div className="demo-done">
            <p className="display mt-3 text-[40px] text-gold-soft">{formatMoney(call.value)}</p>
            <p className="mt-3 text-[14px] leading-snug">”{call.opener}”</p>
            <p className="mt-2 text-[12.5px] text-muted">Nästa steg: {call.close}</p>
            <ul className="mt-5 space-y-2 border-t border-line pt-4">
              {AGENTS.map((a) => (
                <li key={a} className="demo-agent flex items-center gap-2.5 text-[13.5px]" data-demo-agent data-on="false">
                  <span className="flex size-5 items-center justify-center rounded-full bg-ok-soft text-ok">
                    <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                  {a}
                </li>
              ))}
            </ul>
            <div className="rise mt-6 flex flex-wrap gap-3" data-demo-cta hidden>
              <Link href="/start#boka" className="btn">
                Se det på era samtal
              </Link>
              <Link href="/start#raknare" className="btn btn-ghost">
                Räkna på er
              </Link>
            </div>
          </div>
        </section>
      </aside>
    </div>
  )
}
