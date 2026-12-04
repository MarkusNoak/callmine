import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { ActivityFeed } from '@/components/agents/activity-feed'
import { ApproveButton } from '@/components/agents/approve-button'
import { AutoRefresh } from '@/components/auto-refresh'
import { CallTimeline } from '@/components/calls/call-timeline'
import { LeadStatusSelect } from '@/components/calls/lead-status-select'
import { CopyButton } from '@/components/ui/copy-button'
import { NotConfigured } from '@/components/ui/page-head'
import { Mark } from '@/components/ui/mark'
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
                Från {Math.min(20, call.score ?? 0)} till <span className="text-[#e9d8a6]">{call.score}</span> på {formatTime(call.duration_seconds ?? 0)}
              </p>
            </div>
            <p className="font-mono text-[10.5px] tracking-[0.12em] text-white/45 uppercase">{a.signals.length} signaler</p>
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
              <section className="card px-6 py-2 sm:px-8">
                <p className="micro pt-5 pb-2">Vad kunden sa</p>
                <ol>
                  {a.signals.map((s, i) => (
                    <li key={i} className="grid grid-cols-[28px_1fr] gap-3 border-t border-line py-5 first:border-t-0">
                      <span
                        className="mt-0.5 flex size-[22px] items-center justify-center rounded-full font-mono text-[10.5px] text-white"
                        style={{ background: SIGNAL_COLORS[s.type] }}
                      >
                        {i + 1}
                      </span>
                      <div>
                        <div className="flex items-baseline justify-between gap-3 text-xs">
                          <span style={{ color: SIGNAL_COLORS[s.type] }}>{SIGNAL_LABELS[s.type] ?? s.type}</span>
                          <span className="font-mono text-faint">{s.timestamp}</span>
                        </div>
                        <p className="mt-1.5 text-[18px] leading-snug tracking-[-0.015em]">”{s.quote}”</p>
                        <p className="mt-1.5 text-[13px] text-muted">{s.explanation}</p>
                      </div>
                    </li>
                  ))}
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
            <section className="card px-6 pt-5 pb-2">
              <h2 className="micro pb-1">Agenternas steg</h2>
              <ActivityFeed runs={runs} empty="Inga agenter har körts för samtalet." />
            </section>

            {draft && (
              <section className="card p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="micro">Mejlutkast</h2>
                  <Pill tone="wait">Väntar på dig</Pill>
                </div>
                <p className="mt-3 text-[15px]">{String(draft.payload?.subject ?? '')}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed whitespace-pre-line text-muted">{String(draft.payload?.body ?? '')}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <CopyButton text={`${draft.payload?.subject ?? ''}\n\n${draft.payload?.body ?? ''}`} label="Kopiera mejlet" />
                  <ApproveButton id={draft.id} />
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
                      <i className="flex-1 bg-[#8f93b8]" />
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
                  <span className={`font-medium ${t.speaker === seller ? 'text-ink' : 'text-[#5d6290]'}`}>{speakerLabel(t.speaker)}:</span> {t.text}
                </span>
              </p>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
