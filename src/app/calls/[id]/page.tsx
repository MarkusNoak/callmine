import Link from 'next/link'
import { notFound } from 'next/navigation'
import { LeadStatusSelect } from '@/components/calls/lead-status-select'
import { ScoreBadge } from '@/components/ui/score-badge'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  formatDate,
  formatTime,
  OUTCOME_LABELS,
  SIGNAL_LABELS,
  STATUS_LABELS,
} from '@/lib/utils'
import type { Call } from '@/types'

export default async function CallPage({ params }: PageProps<'/calls/[id]'>) {
  const { id } = await params
  const { data } = await createAdminClient()
    .from('calls')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (!data) notFound()

  const call = data as Call
  const { analysis, voice_metrics: metrics, transcript } = call
  const seller = analysis?.seller_speaker
  const speakerLabel = (speaker: string) =>
    !seller ? speaker : speaker === seller ? 'Säljare' : 'Kund'

  return (
    <div className="space-y-8">
      <Link href="/" className="text-sm text-stone-500 hover:underline">
        ← Tillbaka till ringlistan
      </Link>

      <header className="flex items-start gap-4">
        <ScoreBadge score={call.score} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-semibold">
            {[analysis?.customer_name, analysis?.company]
              .filter(Boolean)
              .join(', ') || call.file_name}
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            {call.file_name} · {formatDate(call.created_at)}
            {call.duration_seconds != null &&
              ` · ${formatTime(call.duration_seconds)}`}
            {analysis && ` · ${OUTCOME_LABELS[analysis.outcome]}`}
          </p>
        </div>
        {call.is_lead && <LeadStatusSelect id={call.id} value={call.lead_status} />}
      </header>

      {call.status !== 'done' && (
        <p
          className={`rounded-xl border p-4 text-sm ${
            call.status === 'failed'
              ? 'border-red-300 bg-red-50 text-red-800'
              : 'border-stone-200 bg-white text-stone-600'
          }`}
        >
          {STATUS_LABELS[call.status]}
          {call.error && `: ${call.error}`}
        </p>
      )}

      {analysis && (
        <>
          <section className="grid gap-4 md:grid-cols-2">
            <Card title="Sammanfattning">{analysis.summary}</Card>
            <Card title={call.is_lead ? 'Varför detta är ett lead' : 'Bedömning'}>
              {analysis.why_lead}
            </Card>
            {analysis.suggested_opener && (
              <Card title="Öppna med">{analysis.suggested_opener}</Card>
            )}
            {analysis.suggested_close && (
              <Card title="Föreslaget avslut">{analysis.suggested_close}</Card>
            )}
          </section>

          {analysis.signals.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">Signaler</h2>
              <ul className="mt-3 space-y-3">
                {analysis.signals.map((signal, i) => (
                  <li
                    key={i}
                    className="rounded-xl border border-stone-200 bg-white p-4 text-sm"
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="font-medium">
                        {SIGNAL_LABELS[signal.type] ?? signal.type}
                      </span>
                      <span className="text-stone-500 tabular-nums">
                        {signal.timestamp}
                      </span>
                    </div>
                    <blockquote className="mt-2 border-l-2 border-stone-300 pl-3 text-stone-700 italic">
                      {signal.quote}
                    </blockquote>
                    <p className="mt-2 text-stone-600">{signal.explanation}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="grid gap-4 md:grid-cols-3">
            <ListCard title="Invändningar" items={analysis.objections} />
            <ListCard title="Konkurrenter" items={analysis.competitors} />
            <ListCard title="Produkter" items={analysis.products} />
          </section>
        </>
      )}

      {metrics && metrics.speakers.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Samtalsmått</h2>
          <div className="mt-3 overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-stone-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Talare</th>
                  <th className="px-4 py-2 text-right font-medium">Talandel</th>
                  <th className="px-4 py-2 text-right font-medium">Ord/min</th>
                  <th className="px-4 py-2 text-right font-medium">Svarstid</th>
                  <th className="px-4 py-2 text-right font-medium">Avbrott</th>
                  <th className="px-4 py-2 text-right font-medium">
                    Längsta inlägg
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 tabular-nums">
                {metrics.speakers.map((s) => (
                  <tr key={s.speaker}>
                    <td className="px-4 py-2">{speakerLabel(s.speaker)}</td>
                    <td className="px-4 py-2 text-right">
                      {Math.round(s.talkShare * 100)} %
                    </td>
                    <td className="px-4 py-2 text-right">{s.wordsPerMinute}</td>
                    <td className="px-4 py-2 text-right">
                      {s.avgResponseLatency.toLocaleString('sv-SE')} s
                    </td>
                    <td className="px-4 py-2 text-right">{s.interruptions}</td>
                    <td className="px-4 py-2 text-right">
                      {formatTime(s.longestTurnSeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {metrics.longPauses.length > 0 && (
            <p className="mt-2 text-sm text-stone-500">
              Längsta pauser:{' '}
              {metrics.longPauses
                .map(
                  (p) =>
                    `${p.seconds.toLocaleString('sv-SE')} s vid ${formatTime(p.at)} (bryts av ${speakerLabel(p.brokenBy).toLowerCase()})`,
                )
                .join(', ')}
            </p>
          )}
        </section>
      )}

      {transcript && transcript.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Transkript</h2>
          <div className="mt-3 space-y-3 rounded-xl border border-stone-200 bg-white p-5 text-sm">
            {transcript.map((turn, i) => (
              <p key={i} className="flex gap-3">
                <span className="w-12 shrink-0 text-stone-400 tabular-nums">
                  {formatTime(turn.start)}
                </span>
                <span>
                  <span className="font-medium">
                    {speakerLabel(turn.speaker)}:
                  </span>{' '}
                  {turn.text}
                </span>
              </p>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="text-xs font-medium tracking-wide text-stone-500 uppercase">
        {title}
      </h2>
      <p className="mt-2 text-sm text-stone-800">{children}</p>
    </div>
  )
}

function ListCard({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="text-xs font-medium tracking-wide text-stone-500 uppercase">
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 text-sm text-stone-400">Inga</p>
      ) : (
        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-stone-800">
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
