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
import { ScoreRing } from '@/components/ui/score'
import { Pill } from '@/components/ui/tag'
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
    <div className="space-y-3.5">
      <AutoRefresh active={pending} />
      <Link href="/ringlista" className="text-[13px] text-muted hover:text-ink">
        ← Ringlista
      </Link>

      <header className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0">
            <h1 className="text-[30px] leading-tight font-medium tracking-[-0.035em]">{title}</h1>
            <p className="mt-1 text-[13px] text-muted">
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
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {call.is_lead && <LeadStatusSelect id={call.id} value={call.lead_status} />}
              {call.crm_ref && <Pill tone="ok">Loggat i CRM</Pill>}
              {pending && <Pill tone="accent">{STATUS_LABELS[call.status]}</Pill>}
            </div>
          </div>
          {a && (
            <div className="flex items-center gap-6">
              {call.deal_value ? (
                <div className="text-right">
                  <b className="block text-[26px] font-medium tracking-[-0.035em] tabular-nums">{formatMoney(call.deal_value)}</b>
                  <span className="label">uppskattat värde</span>
                </div>
              ) : null}
              <ScoreRing value={call.score ?? 0} />
            </div>
          )}
        </div>

        {transcript && transcript.length > 0 && a && (
          <div className="mt-6">
            <CallTimeline turns={transcript} duration={call.duration_seconds ?? 0} seller={seller} signals={a.signals} />
          </div>
        )}
      </header>

      {call.status === 'failed' && (
        <p className="card p-4 text-sm text-bad">
          {STATUS_LABELS.failed}
          {call.error && `: ${call.error}`}
        </p>
      )}

      {a && (
        <div className="grid gap-3.5 lg:grid-cols-[7fr_5fr]">
          <div className="space-y-3.5">
            {a.signals.length > 0 && (
              <section className="card space-y-2.5 p-5">
                <h2 className="text-[15px] font-medium">Vad kunden sa</h2>
                {a.signals.map((s, i) => (
                  <div key={i} className="rounded-xl border-l-[3px] bg-[#f7f8fb] px-4 py-3" style={{ borderColor: SIGNAL_COLORS[s.type] }}>
                    <div className="flex items-center justify-between text-[11.5px] font-medium" style={{ color: SIGNAL_COLORS[s.type] }}>
                      <span className="flex items-center gap-2">
                        <span className="flex size-4 items-center justify-center rounded-full text-[9.5px] text-white" style={{ background: SIGNAL_COLORS[s.type] }}>
                          {i + 1}
                        </span>
                        {SIGNAL_LABELS[s.type] ?? s.type}
                      </span>
                      <span className="font-mono font-normal text-muted">{s.timestamp}</span>
                    </div>
                    <p className="mt-1.5 text-[15px] tracking-[-0.01em]">”{s.quote}”</p>
                    <p className="mt-1 text-xs text-muted">{s.explanation}</p>
                  </div>
                ))}
              </section>
            )}

            {a.suggested_opener && (
              <section className="flex flex-col items-start justify-between gap-4 rounded-[18px] bg-ink p-5 text-white sm:flex-row sm:items-center">
                <div>
                  <span className="text-[11.5px] text-white/60">Öppna med</span>
                  <p className="mt-1 text-[15px] leading-snug">{a.suggested_opener}</p>
                  {a.suggested_close && <p className="mt-2 text-xs text-white/60">Nästa steg: {a.suggested_close}</p>}
                </div>
                <CopyButton text={a.suggested_opener} className="btn bg-white text-ink hover:bg-white/90" />
              </section>
            )}

            <section className="card grid gap-5 p-5 sm:grid-cols-2">
              <div>
                <h2 className="label">Sammanfattning</h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed">{a.summary || '–'}</p>
              </div>
              <div>
                <h2 className="label">{call.is_lead ? 'Varför det är ett lead' : 'Bedömning'}</h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed">{a.why_lead || '–'}</p>
              </div>
              {a.value_basis && (
                <div>
                  <h2 className="label">Värdet bygger på</h2>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed">{a.value_basis}</p>
                </div>
              )}
              {[
                ['Invändningar', a.objections],
                ['Konkurrenter', a.competitors],
                ['Produkter', a.products],
              ].map(([label, items]) =>
                (items as string[]).length ? (
                  <div key={label as string}>
                    <h2 className="label">{label as string}</h2>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {(items as string[]).map((x) => (
                        <span key={x} className="rounded-full bg-[#f1f2f8] px-2.5 py-1 text-xs">{x}</span>
                      ))}
                    </div>
                  </div>
                ) : null,
              )}
            </section>
          </div>

          <aside className="space-y-3.5">
            <section className="card px-5 pt-4 pb-2">
              <h2 className="pb-1 text-[15px] font-medium">Agenternas steg</h2>
              <ActivityFeed runs={runs} empty="Inga agenter har körts för samtalet." />
            </section>

            {draft && (
              <section className="card p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[15px] font-medium">Mejlutkast</h2>
                  <Pill tone="wait">Väntar på dig</Pill>
                </div>
                <p className="mt-3 text-[13px] font-medium">{String(draft.payload?.subject ?? '')}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed whitespace-pre-line text-muted">{String(draft.payload?.body ?? '')}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <CopyButton text={`${draft.payload?.subject ?? ''}\n\n${draft.payload?.body ?? ''}`} label="Kopiera mejlet" />
                  <ApproveButton id={draft.id} />
                </div>
              </section>
            )}

            {a.coaching_tip && (
              <section className="card p-5">
                <h2 className="text-[15px] font-medium">Tips till säljaren</h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{a.coaching_tip}</p>
              </section>
            )}

            {metrics && metrics.speakers.length > 0 && (
              <section className="card p-5">
                <h2 className="text-[15px] font-medium">Samtalsmått</h2>
                {sellerShare != null && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-muted">
                      <span>Säljaren {Math.round(sellerShare * 100)} %</span>
                      <span>Kunden {Math.round((1 - sellerShare) * 100)} %</span>
                    </div>
                    <div className="mt-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
                      <i className="bg-accent" style={{ width: `${sellerShare * 100}%` }} />
                      <i className="flex-1 bg-[#22c3e6]" />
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
        <details className="card group p-5">
          <summary className="cursor-pointer list-none text-[15px] font-medium">
            Transkript <span className="text-xs font-normal text-muted group-open:hidden">· visa</span>
          </summary>
          <div className="mt-4 space-y-2.5 text-[13.5px]">
            {transcript.map((t, i) => (
              <p key={i} className="grid grid-cols-[48px_1fr] gap-3">
                <span className="font-mono text-xs text-faint tabular-nums">{formatTime(t.start)}</span>
                <span>
                  <span className={`font-medium ${t.speaker === seller ? 'text-accent-ink' : 'text-[#0e8fae]'}`}>{speakerLabel(t.speaker)}:</span> {t.text}
                </span>
              </p>
            ))}
          </div>
        </details>
      )}
    </div>
  )
}
