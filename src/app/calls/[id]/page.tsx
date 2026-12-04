import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { ActivityFeed } from '@/components/agents/activity-feed'
import { ApproveButton } from '@/components/agents/approve-button'
import { AutoRefresh } from '@/components/auto-refresh'
import { CallTimeline, curvePoints } from '@/components/calls/call-timeline'
import { QuoteCard } from '@/components/calls/quote-card'
import { SharePanel } from '@/components/calls/share-panel'
import { LeadStatusSelect } from '@/components/calls/lead-status-select'
import { CopyButton } from '@/components/ui/copy-button'
import { NotConfigured } from '@/components/ui/page-head'
import { Avatar, Mark } from '@/components/ui/mark'
import { Rolling } from '@/components/ui/rolling'
import { confidence, Score } from '@/components/ui/score'
import { Pill, SignalTag } from '@/components/ui/tag'
import { getCall, isReady, listAgentRuns } from '@/lib/data'
import {
  formatDate,
  formatMoney,
  formatTime,
  OUTCOME_LABELS,
  SIGNAL_COLORS,
  SIGNAL_LABELS,
  STATUS_LABELS,
} from '@/lib/utils'

const NUMBERS: Record<string, number> = { en: 1, ett: 1, två: 2, tre: 3, fyra: 4, fem: 5, sex: 6, sju: 7, åtta: 8, nio: 9, tio: 10 }

/** Förslag på offertrader: antal och à-pris om samtalet nämnde dem, annars hela värdet på en rad. */
function quoteLines(products: string[], basis: string | null | undefined, value: number | null) {
  const name = products[0] ?? 'Tjänst'
  const m = basis?.match(/(\d+|\p{L}+)\s+[^à]*?à\s*([\d\s]+)\s*kr/iu)
  const qty = m ? Number(m[1]) || NUMBERS[m[1].toLowerCase()] : 0
  const price = m ? Number(m[2].replace(/\s/g, '')) : 0
  if (qty && price) {
    const rest = (value ?? 0) - qty * price
    return [{ name, qty, price }, ...(rest > 0 ? [{ name: 'Övrigt enligt samtal', qty: 1, price: rest }] : [])]
  }
  return [{ name, qty: 1, price: value ?? 0 }]
}

const STEP_LABELS: Record<string, string> = { crm: 'CRM', followup: 'Mejl', slack: 'Slack', coach: 'Coach' }

export default async function CallPage({ params }: PageProps<'/calls/[id]'>) {
  await connection()
  if (!isReady()) return <NotConfigured />
  const { id } = await params
  const call = await getCall(id)
  if (!call) notFound()
  const runs = await listAgentRuns({ callId: id, limit: 20 })

  const { analysis: a, voice_metrics: metrics, transcript } = call
  const seller = a?.seller_speaker
  const speakerLabel = (s: string) => (!seller ? s : s === seller ? (call.seller_name ?? 'Säljare') : (a?.customer_name ?? 'Kund'))
  const title = a?.customer_name || a?.company || call.file_name
  const draft = runs.find((r) => r.agent === 'followup' && r.status === 'needs_approval')
  const pending = call.status !== 'done' && call.status !== 'failed'
  const sellerShare = metrics?.speakers.find((s) => s.speaker === seller)?.talkShare
  const curve = a ? curvePoints(a.signals, call.score ?? 0) : null
  const impact = new Map(curve?.points.map((p) => [p.n, p]) ?? [])
  const top = a?.signals[0]
  const shareText = a
    ? [
        `🔥 Möjlighet: ${title}${call.deal_value ? ` · ${formatMoney(call.deal_value)}` : ''} · ${call.score} % chans`,
        top && `”${top.quote}” (${SIGNAL_LABELS[top.type] ?? top.type}, ${top.timestamp})`,
        a.suggested_close && `Nästa steg: ${a.suggested_close}`,
        call.seller_name && `Säljare: ${call.seller_name}`,
      ]
        .filter(Boolean)
        .join('\n')
    : ''

  return (
    <div className="space-y-6">
      <AutoRefresh active={pending} />
      <Link href="/ringlista" className="text-[13px] text-muted hover:text-ink">
        ← Ringlista
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-8 pt-2">
        <div className="min-w-0">
          <p className="micro">
            {call.is_lead ? 'Möjlighet' : 'Samtal'}
            {a && <span className="ml-2 normal-case tracking-normal text-faint">{confidence(call.score)}</span>}
          </p>
          <h1 className="display mt-3 text-[40px] sm:text-[56px]">{title}</h1>
          <p className="mt-3 text-[14px] text-muted">
            {[
              a?.customer_name && a?.company,
              call.seller_name && `Säljare ${call.seller_name}`,
              formatDate(call.created_at),
              call.duration_seconds != null && formatTime(call.duration_seconds),
              a && OUTCOME_LABELS[a.outcome],
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {call.is_lead && <LeadStatusSelect id={call.id} value={call.lead_status} />}
            {a && [...new Set(a.signals.map((s) => s.type))].map((t) => <SignalTag key={t} type={t} chip />)}
            {call.crm_ref && <Pill tone="ok">Loggat i CRM</Pill>}
            {pending && <Pill tone="accent">{STATUS_LABELS[call.status]}</Pill>}
            {call.is_lead && a && (
              <>
                <a href="#offert" className="btn btn-ghost ml-1">
                  Offert
                </a>
                <a href="#dela" className="btn">
                  Dela ↗
                </a>
              </>
            )}
          </div>
        </div>
        {a && (
          <div className="flex items-end gap-8">
            {call.deal_value ? (
              <div className="text-right">
                <p className="micro">Uppskattat värde</p>
                <Rolling text={formatMoney(call.deal_value)} className="display mt-2 text-[36px]" />
              </div>
            ) : null}
            <div className="text-right">
              <p className="micro">Sannolikhet</p>
              <div className="mt-2">
                <Score value={call.score} large />
              </div>
            </div>
          </div>
        )}
      </header>

      {call.status === 'failed' && (
        <p className="card p-4 text-sm text-bad">
          {STATUS_LABELS.failed}
          {call.error && `: ${call.error}`}
        </p>
      )}

      {transcript && transcript.length > 0 && a && (
        <section className="aurora px-6 pt-7 pb-6 sm:px-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10.5px] tracking-[0.12em] text-white/45 uppercase">Chansen till affär, genom samtalet</p>
              <p className="mt-2 text-[22px] tracking-[-0.02em] text-white">
                Chansen gick från {curve?.base} % till <span className="glow-text text-[#e9d8a6]">{call.score} %</span> på{' '}
                {formatTime(call.duration_seconds ?? 0)}
              </p>
              <p className="mt-2 max-w-[560px] text-[13px] leading-relaxed text-white/55">
                Kurvan är AI:ns bedömning av hur troligt det är att samtalet blir en affär, minut för minut. Varje
                numrerad prick är något kunden sa. Köpsignaler lyfter kurvan, risk att kunden lämnar sänker den.
              </p>
            </div>
            <div className="flex gap-4 font-mono text-[10.5px] text-white/55">
              {[...new Set(a.signals.map((x) => x.type))].map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <i className="size-2 rounded-full" style={{ background: SIGNAL_COLORS[t], boxShadow: `0 0 8px ${SIGNAL_COLORS[t]}` }} />
                  {SIGNAL_LABELS[t] ?? t}
                </span>
              ))}
            </div>
          </div>
          <CallTimeline
            turns={transcript}
            duration={call.duration_seconds ?? 0}
            seller={seller}
            signals={a.signals}
            score={call.score ?? 0}
          />
        </section>
      )}

      {a && (
        <div className="grid gap-6 lg:grid-cols-[7fr_5fr]">
          <div className="space-y-6">
            {a.signals.length > 0 && (
              <section className="card p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <p className="micro">Vad kunden sa</p>
                  <span className="font-mono text-[10.5px] text-faint">{a.signals.length} ögonblick</span>
                </div>
                <ol className="relative mt-6">
                  {/* En glödande tråd genom samtalet. */}
                  <span
                    className="absolute top-3 bottom-3 left-[13px] w-px bg-gradient-to-b from-gold-soft via-violet/60 to-transparent shadow-[0_0_10px_rgb(233_216_166/.6)]"
                    aria-hidden
                  />
                  {a.signals.map((s, i) => {
                    const p = impact.get(i + 1)
                    const color = SIGNAL_COLORS[s.type]
                    return (
                      <li key={i} className="rise relative grid grid-cols-[28px_1fr] gap-4 pb-6 last:pb-0" style={{ '--delay': `${0.1 + i * 0.1}s` } as React.CSSProperties}>
                        <span
                          className="relative z-10 mt-3 flex size-[27px] items-center justify-center rounded-full font-mono text-[11px] text-paper ring-4 ring-paper"
                          style={{ background: color, boxShadow: `0 0 18px ${color}` }}
                        >
                          {i + 1}
                        </span>
                        <div className="glass rounded-2xl p-4 transition-transform hover:-translate-y-0.5">
                          <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                            <span className="rounded-full px-2 py-0.5" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}>
                              {SIGNAL_LABELS[s.type] ?? s.type}
                            </span>
                            <span className="font-mono text-faint">{s.timestamp}</span>
                            {p && (
                              <span className={`ml-auto font-mono ${p.delta >= 0 ? 'text-ok' : 'text-bad'}`}>
                                {p.delta >= 0 ? '+' : '−'}
                                {Math.abs(p.delta)} → {p.v} %
                              </span>
                            )}
                          </div>
                          <p className="mt-2.5 text-[19px] leading-snug tracking-[-0.015em]">
                            <span className="text-gold-soft">”</span>
                            {s.quote}
                            <span className="text-gold-soft">”</span>
                          </p>
                          <p className="mt-2 text-[13px] text-muted">{s.explanation}</p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </section>
            )}

            {a.suggested_opener && (
              <section className="stage p-5 sm:p-10">
                <div className="card mx-auto max-w-[520px] p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="micro">Förberedelse</p>
                      <p className="mt-1.5 text-[20px] tracking-[-0.02em]">{title}</p>
                    </div>
                    <Score value={call.score} />
                  </div>
                  <dl className="mt-4 grid grid-cols-3 gap-3 text-[13px]">
                    <div>
                      <dt className="text-[11px] text-muted">Säljare</dt>
                      <dd className="mt-0.5">{call.seller_name ?? '–'}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">Värde</dt>
                      <dd className="mt-0.5 tabular-nums">{call.deal_value ? formatMoney(call.deal_value) : '–'}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">Produkt</dt>
                      <dd className="mt-0.5 truncate">{a.products[0] ?? '–'}</dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex gap-3 border-t border-line pt-4">
                    <Mark className="mt-0.5 size-5 shrink-0" />
                    <div>
                      <p className="text-[15px] leading-snug">{a.suggested_opener}</p>
                      {a.suggested_close && <p className="mt-2 text-[13px] text-muted">Nästa steg: {a.suggested_close}</p>}
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                    <CopyButton text={a.suggested_opener} className="btn btn-ghost" />
                    <a href="#transkript" className="btn btn-ghost">Transkript</a>
                    {call.customer_phone && (
                      <a href={`tel:${call.customer_phone.replace(/\s/g, '')}`} className="btn ml-auto">
                        Ring nu
                      </a>
                    )}
                  </div>
                </div>
              </section>
            )}

            <section className="card grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
              <div>
                <h2 className="micro">Sammanfattning</h2>
                <p className="mt-2 text-[14px] leading-relaxed">{a.summary || '–'}</p>
              </div>
              <div>
                <h2 className="micro">{call.is_lead ? 'Varför det är ett lead' : 'Bedömning'}</h2>
                <p className="mt-2 text-[14px] leading-relaxed">{a.why_lead || '–'}</p>
              </div>
              {a.value_basis && (
                <div>
                  <h2 className="micro">Värdet bygger på</h2>
                  <p className="mt-2 text-[14px] leading-relaxed">{a.value_basis}</p>
                </div>
              )}
              {[
                ['Invändningar', a.objections],
                ['Konkurrenter', a.competitors],
                ['Produkter', a.products],
              ].map(([label, items]) =>
                (items as string[]).length ? (
                  <div key={label as string}>
                    <h2 className="micro">{label as string}</h2>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(items as string[]).map((x) => (
                        <span key={x} className="tag tag-soft">{x}</span>
                      ))}
                    </div>
                  </div>
                ) : null,
              )}
            </section>
          </div>

          <aside className="space-y-6">
            {call.is_lead && (
              <div id="dela" className="scroll-mt-24">
                <SharePanel callId={call.id} message={shareText} path={`/calls/${call.id}`} />
              </div>
            )}

            {call.is_lead && (
              <div id="offert" className="scroll-mt-24">
                <QuoteCard
                  customer={a.customer_name || title}
                  company={a.company || null}
                  seller={call.seller_name}
                  basis={a.value_basis || null}
                  lines={quoteLines(a.products, a.value_basis, call.deal_value)}
                />
              </div>
            )}

            <section className="card overflow-hidden p-0">
              <div className="flex items-center justify-between px-6 pt-5">
                <h2 className="micro">Agenternas steg</h2>
                <span className="font-mono text-[10.5px] text-faint">{runs.length} körningar</span>
              </div>
              {/* Kedjan: samtal in, analys, och sedan varje agent. */}
              <div className="flex items-center gap-1.5 px-6 pt-4 font-mono text-[10px] tracking-[0.08em] uppercase">
                {['Samtal', 'Analys', ...runs.slice().reverse().map((r) => r.agent)].slice(0, 6).map((step, i, all) => {
                  const run = runs.find((r) => r.agent === step)
                  const tone = !run ? 'text-ink bg-white/10' : run.status === 'done' ? 'text-ok bg-ok-soft' : run.status === 'needs_approval' ? 'text-wait bg-wait-soft' : run.status === 'failed' ? 'text-bad bg-bad-soft' : 'text-muted bg-chip'
                  return (
                    <span key={step + i} className="flex items-center gap-1.5">
                      <span className={`rounded-full px-2 py-1 ${tone}`}>{STEP_LABELS[step] ?? step}</span>
                      {i < all.length - 1 && <span className="run-line relative block h-px w-3 overflow-hidden bg-white/15" />}
                    </span>
                  )
                })}
              </div>
              <div className="px-6 pb-2">
                <ActivityFeed runs={runs} empty="Inga agenter har körts för samtalet." />
              </div>
            </section>

            {draft && (
              <section className="card overflow-hidden p-0">
                <div className="flex items-center justify-between gap-3 border-b border-line bg-white/[0.03] px-5 py-3">
                  <div className="flex items-center gap-1.5" aria-hidden>
                    <i className="size-2.5 rounded-full bg-white/15" />
                    <i className="size-2.5 rounded-full bg-white/15" />
                    <i className="size-2.5 rounded-full bg-white/15" />
                  </div>
                  <span className="micro">Mejlutkast</span>
                  <Pill tone="wait">Väntar på dig</Pill>
                </div>
                <dl className="divide-y divide-line px-5 text-[13px]">
                  <div className="flex gap-3 py-2.5">
                    <dt className="w-12 text-faint">Till</dt>
                    <dd className="flex items-center gap-2">
                      <Avatar name={title} className="size-5 text-[9px]" />
                      {title}
                    </dd>
                  </div>
                  <div className="flex gap-3 py-2.5">
                    <dt className="w-12 text-faint">Ämne</dt>
                    <dd className="text-ink">{String(draft.payload?.subject ?? '')}</dd>
                  </div>
                </dl>
                <p className="border-t border-line px-5 py-4 text-[13.5px] leading-relaxed whitespace-pre-line text-ink/80">
                  {String(draft.payload?.body ?? '')}
                </p>
                <div className="flex flex-wrap gap-2 border-t border-line px-5 py-4">
                  <ApproveButton id={draft.id} />
                  <CopyButton text={`${draft.payload?.subject ?? ''}\n\n${draft.payload?.body ?? ''}`} label="Kopiera mejlet" className="btn btn-ghost" />
                </div>
              </section>
            )}

            {a.coaching_tip && (
              <section className="card p-6">
                <h2 className="micro">Tips till säljaren</h2>
                <p className="mt-2 text-[14px] leading-relaxed">{a.coaching_tip}</p>
              </section>
            )}

            {metrics && metrics.speakers.length > 0 && (
              <section className="card p-6">
                <h2 className="micro">Samtalsmått</h2>
                {sellerShare != null && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-muted">
                      <span>Säljaren {Math.round(sellerShare * 100)} %</span>
                      <span>Kunden {Math.round((1 - sellerShare) * 100)} %</span>
                    </div>
                    <div className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
                      <i className="bg-ink" style={{ width: `${sellerShare * 100}%` }} />
                      <i className="flex-1 bg-violet" />
                    </div>
                  </div>
                )}
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
                  {metrics.speakers.map((s) => (
                    <div key={s.speaker}>
                      <dt className="label">{speakerLabel(s.speaker)}</dt>
                      <dd className="mt-0.5 tabular-nums">
                        {s.wordsPerMinute} ord/min · {s.interruptions} avbrott
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </aside>
        </div>
      )}

      {transcript && transcript.length > 0 && (
        <details id="transkript" className="card group p-6">
          <summary className="micro cursor-pointer list-none">
            Transkript <span className="normal-case tracking-normal text-faint group-open:hidden">· visa</span>
          </summary>
          <div className="mt-4 space-y-2.5 text-[14px] leading-relaxed">
            {transcript.map((t, i) => (
              <p key={i} className="grid grid-cols-[48px_1fr] gap-3">
                <span className="font-mono text-xs text-faint tabular-nums">{formatTime(t.start)}</span>
                <span>
                  <span className={`font-medium ${t.speaker === seller ? 'text-ink' : 'text-violet'}`}>{speakerLabel(t.speaker)}:</span> {t.text}
                </span>
              </p>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
