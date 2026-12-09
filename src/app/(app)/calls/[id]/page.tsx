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
import { SignalFeedback, ValueFeedback } from '@/components/calls/feedback'
import { FeedbackMount } from '@/components/feedback-mount'
import { HistoryStrip } from '@/components/customer/history-strip'
import { DeleteConfirm } from '@/components/privacy/delete-confirm'
import { CopyButton } from '@/components/ui/copy-button'
import { NotConfigured } from '@/components/ui/page-head'
import { Avatar, Mark } from '@/components/ui/mark'
import { Rolling } from '@/components/ui/rolling'
import { Dial } from '@/components/ui/dial'
import { confidence, Score } from '@/components/ui/score'
import { Pill, SignalTag } from '@/components/ui/tag'
import { quoteLinesFor } from '@/lib/agents/run'
import { customerKey, findCustomer } from '@/lib/customers'
import { getCall, isReady, listAgentRuns, listCalls } from '@/lib/data'
import { listCallFeedback } from '@/lib/learning/feedback'
import { canDelete } from '@/lib/privacy'
import { correctedValue } from '@/lib/learning/types'
import {
  formatDate,
  formatMoney,
  formatTime,
  OUTCOME_LABELS,
  SIGNAL_COLORS,
  SIGNAL_LABELS,
  STATUS_LABELS,
} from '@/lib/utils'

const STEP_LABELS: Record<string, string> = { crm: 'CRM', followup: 'Mejl', slack: 'Slack', coach: 'Coach', quote: 'Offert', churn: 'Larm', booking: 'Möte' }

export default async function CallPage({ params }: PageProps<'/calls/[id]'>) {
  await connection()
  if (!isReady()) return <NotConfigured />
  const { id } = await params
  const call = await getCall(id)
  if (!call) notFound()
  const key = customerKey(call)
  const [runs, all, feedback, mayDelete] = await Promise.all([
    listAgentRuns({ callId: id, limit: 20 }),
    key ? listCalls() : null,
    listCallFeedback(id),
    canDelete(),
  ])
  // Kundens tidigare samtal, för länken till kundens tidslinje.
  const customer = key && all ? findCustomer(all, key) : null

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
  // Säljarnas senaste svar per signal, och det rättade värdet om någon rättat det.
  const signalFeedback = new Map(feedback.filter((f) => f.kind === 'signal').map((f) => [f.target.index, f]))
  const shareText = a
    ? [
        `Möjlighet: ${title}${call.deal_value ? ` · ${formatMoney(call.deal_value)}` : ''} · ${call.score} % chans`,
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
      <FeedbackMount />
      <Link href="/ringlista" className="text-[13px] text-muted hover:text-ink">
        ← Ringlista
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-5 pt-2 sm:gap-8">
        <div className="min-w-0">
          <p className="micro">
            {call.is_lead ? 'Möjlighet' : 'Samtal'}
            {a && <span className="ml-2 normal-case tracking-normal text-faint">{confidence(call.score)}</span>}
          </p>
          <h1 className="display mt-3 text-[32px] leading-[1.05] sm:text-[56px]">{title}</h1>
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
            {call.is_lead && <LeadStatusSelect id={call.id} value={call.lead_status} dealValue={call.deal_value} />}
            {a && [...new Set(a.signals.map((s) => s.type))].map((t) => <SignalTag key={t} type={t} chip />)}
            {call.crm_ref && <Pill tone="ok">Loggat i CRM</Pill>}
            {pending && <Pill tone="accent">{STATUS_LABELS[call.status]}</Pill>}
            {call.is_lead && a && (
              <>
                <a href="#offert" className="btn btn-ghost ml-1 max-sm:hidden">
                  Offert
                </a>
                <a href="#dela" className="btn max-sm:hidden">
                  Dela ↗
                </a>
              </>
            )}
          </div>
        </div>
        {a && (
          <div className="flex w-full items-end justify-between gap-8 sm:w-auto sm:justify-end">
            {call.deal_value ? (
              <div className="sm:text-right">
                <p className="micro">Uppskattat värde</p>
                <Rolling text={formatMoney(call.deal_value)} className="display mt-2 text-[30px] sm:text-[36px]" />
                <p className="mt-1 font-mono text-[11px] text-muted sm:hidden">{call.score} % chans</p>
                <div className="mt-1">
                  <ValueFeedback callId={call.id} value={call.deal_value} corrected={correctedValue(feedback)} />
                </div>
              </div>
            ) : null}
            <div className="flex flex-col items-center max-sm:hidden">
              <p className="micro">Sannolikhet</p>
              <div className="mt-2">
                <Dial value={call.score} />
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobil: det säljaren behöver mellan samtalen, direkt under rubriken. */}
      {a && (top || a.suggested_opener) && (
        <section className="card card-pad lg:hidden" aria-label="Nästa steg">
          {top && (
            <p className="text-[17px] leading-snug tracking-[-0.01em]">
              <span className="text-faint">”</span>
              {top.quote}
              <span className="text-faint">”</span>
              <span className="mt-1 block font-mono text-[11px] text-faint">
                {SIGNAL_LABELS[top.type] ?? top.type} · {top.timestamp}
              </span>
            </p>
          )}
          {a.suggested_opener && (
            <div className={`flex gap-3 ${top ? 'mt-4 border-t border-line pt-4' : ''}`}>
              <Mark className="mt-0.5 size-5 shrink-0" />
              <div className="min-w-0">
                <p className="text-[15px] leading-snug">{a.suggested_opener}</p>
                {a.suggested_close && <p className="mt-2 text-[13px] text-muted">Nästa steg: {a.suggested_close}</p>}
              </div>
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-2">
            {call.customer_phone ? (
              <a href={`tel:${call.customer_phone.replace(/\s/g, '')}`} className="btn btn-primary btn-lg justify-center">
                Ring nu
              </a>
            ) : (
              <a href="#offert" className="btn btn-primary btn-lg justify-center">
                Offert
              </a>
            )}
            {a.suggested_opener ? (
              <CopyButton text={a.suggested_opener} label="Kopiera öppning" className="btn btn-lg justify-center" />
            ) : (
              <a href="#transkript" className="btn btn-lg justify-center">Transkript</a>
            )}
          </div>
        </section>
      )}

      {customer && customer.calls.length > 1 && <HistoryStrip customer={customer} current={call.id} />}

      {call.status === 'failed' && (
        <p className="card p-4 text-sm text-bad">
          {STATUS_LABELS.failed}
          {call.error && `: ${call.error}`}
        </p>
      )}

      {/* Utan analys finns inget "Mer om samtalet", så raderingen står här i stället. */}
      {!a && call.status === 'failed' && mayDelete && (
        <section className="card-quiet card-pad" aria-labelledby="radera-samtalet">
          <h2 id="radera-samtalet" className="micro rule">
            Radera samtalet
          </h2>
          <div className="mt-3">
            <DeleteConfirm
              endpoint={`/api/calls/${call.id}`}
              label="Radera samtalet"
              consequence="Inspelningen och det som hör till samtalet raderas."
              redirectTo="/ringlista"
            />
          </div>
        </section>
      )}

      {transcript && transcript.length > 0 && a && (
        <section className="aurora px-6 pt-7 pb-6 sm:px-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10.5px] tracking-[0.12em] text-white/45 uppercase">Chansen till affär, genom samtalet</p>
              <p className="mt-2 text-[22px] tracking-[-0.02em] text-white">
                Chansen gick från {curve?.base} % till <span className="text-white">{call.score} %</span> på{' '}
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
            uid={call.id}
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
              <section className="card instr p-6 sm:p-8">
                <div className="flex items-center gap-3">
                  <p className="micro rule flex-1">Vad kunden sa</p>
                  <span className="font-mono text-[10.5px] text-faint">{a.signals.length} ögonblick</span>
                </div>
                <ol className="relative mt-6">
                  {/* En glödande tråd genom samtalet. */}
                  <span
                    className="absolute top-3 bottom-3 left-[13px] w-px bg-[repeating-linear-gradient(to_bottom,rgb(var(--fg-rgb)/.22)_0_2px,transparent_2px_6px)]"
                    aria-hidden
                  />
                  {a.signals.map((s, i) => {
                    const p = impact.get(i + 1)
                    const color = SIGNAL_COLORS[s.type]
                    return (
                      <li key={i} className="rise relative grid grid-cols-[28px_1fr] gap-4 pb-6 last:pb-0" style={{ '--delay': `${0.1 + i * 0.1}s` } as React.CSSProperties}>
                        <span
                          className="moment z-10 mt-3 size-[27px] font-mono text-[11px] ring-4 ring-paper"
                          style={{ '--c': color } as React.CSSProperties}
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
                            <span className="text-faint">”</span>
                            {s.quote}
                            <span className="text-faint">”</span>
                          </p>
                          <div className="mt-2 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                            <p className="text-[13px] text-muted">{s.explanation}</p>
                            <SignalFeedback callId={call.id} index={i} type={s.type} current={signalFeedback.get(i)} />
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </section>
            )}

            {a.suggested_opener && (
              <section className="stage p-5 max-lg:hidden sm:p-10">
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

            <section className="card instr grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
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

            {call.is_lead && (
              <div id="offert" className="scroll-mt-24">
                <QuoteCard
                  callId={call.id}
                  customer={a.customer_name || title}
                  company={a.company || null}
                  seller={call.seller_name}
                  basis={a.value_basis || null}
                  lines={quoteLinesFor(call)}
                />
              </div>
            )}

            {/* Det som inte behövs för nästa steg ligger ihopfällt. */}
            <details className="more-details group" data-open-on-hash>
              <summary className="more-summary">
                <span>Mer om samtalet</span>
                <span className="text-faint">Dela, agenternas steg, tips och samtalsmått{mayDelete && ', radering'}</span>
              </summary>
              <div className="mt-6 space-y-6">
              {call.is_lead && (
                <div id="dela" className="scroll-mt-24">
                  <SharePanel callId={call.id} message={shareText} path={`/calls/${call.id}`} />
                </div>
              )}

              <section className="card overflow-hidden p-0">
                <div className="flex items-center justify-between px-6 pt-5">
                  <h2 className="micro rule flex-1 pr-3">Agenternas steg</h2>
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

              {a.coaching_tip && (
                <section className="card p-6">
                  <h2 className="micro rule">Tips till säljaren</h2>
                  <p className="mt-2 text-[14px] leading-relaxed">{a.coaching_tip}</p>
                </section>
              )}

              {metrics && metrics.speakers.length > 0 && (
                <section className="card instr p-6">
                  <h2 className="micro rule">Samtalsmått</h2>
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

              {mayDelete && (
                <section className="card-quiet card-pad" aria-labelledby="radera-samtalet">
                  <h2 id="radera-samtalet" className="micro rule">
                    Radera samtalet
                  </h2>
                  <p className="mt-2 mb-4 text-[13px] leading-relaxed text-muted">
                    Tar bort inspelningen, transkriptet, analysen, återkopplingen och agenternas steg för det här samtalet. Andra
                    samtal med kunden står kvar.
                  </p>
                  <DeleteConfirm
                    endpoint={`/api/calls/${call.id}`}
                    label="Radera samtalet"
                    consequence="Samtalet och allt som hör till det raderas."
                    redirectTo="/ringlista"
                  />
                </section>
              )}
              </div>
            </details>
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
