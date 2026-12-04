import Link from 'next/link'
import { connection } from 'next/server'
import { LeadStatusSelect } from '@/components/calls/lead-status-select'
import { UploadZone } from '@/components/calls/upload-zone'
import { ScoreBadge } from '@/components/ui/score-badge'
import { createAdminClient, isSupabaseConfigured } from '@/lib/supabase/admin'
import {
  formatDate,
  LEAD_STATUS_LABELS,
  SIGNAL_LABELS,
  STATUS_LABELS,
} from '@/lib/utils'
import type { Call } from '@/types'

type CallRow = Omit<Call, 'transcript' | 'voice_metrics'>

export default async function Home() {
  // Ringlistan ska alltid läsas vid anropet, aldrig förrenderas vid bygget.
  await connection()

  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-6">
        <h1 className="text-lg font-semibold">Appen är inte konfigurerad</h1>
        <p className="mt-2 text-sm text-stone-700">
          Kopiera <code>.env.local.example</code> till <code>.env.local</code>,
          fyll i nycklarna och starta om. Stegen står i README.
        </p>
      </div>
    )
  }

  const { data, error } = await createAdminClient()
    .from('calls')
    .select(
      'id, created_at, file_name, storage_path, status, error, language, duration_seconds, analysis, score, is_lead, lead_status',
    )
    .order('score', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) {
    return (
      <p className="rounded-xl border border-red-300 bg-red-50 p-6 text-sm text-red-800">
        Kunde inte läsa samtalen: {error.message}
      </p>
    )
  }

  const calls = (data ?? []) as CallRow[]
  const leads = calls.filter((c) => c.status === 'done' && c.is_lead)
  const open = leads.filter((c) => c.lead_status === 'new')
  const handled = leads.filter((c) => c.lead_status !== 'new')
  const won = leads.filter((c) => c.lead_status === 'won').length
  const others = calls.filter((c) => !(c.status === 'done' && c.is_lead))

  return (
    <div className="space-y-10">
      <UploadZone />

      <section>
        <div className="flex items-baseline justify-between">
          <h1 className="text-xl font-semibold">Ringlista</h1>
          <p className="text-sm text-stone-500">
            {open.length} att ringa · {handled.length} hanterade · {won} affärer
          </p>
        </div>

        {open.length === 0 ? (
          <p className="mt-4 rounded-xl border border-stone-200 bg-white p-6 text-sm text-stone-500">
            Inga öppna leads. Ladda upp inspelningar så hamnar samtalen med
            missade affärer här, med det mest lovande överst.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {open.map((call) => (
              <LeadCard key={call.id} call={call} />
            ))}
          </ol>
        )}
      </section>

      {handled.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Hanterade leads</h2>
          <ol className="mt-4 space-y-3">
            {handled.map((call) => (
              <LeadCard key={call.id} call={call} />
            ))}
          </ol>
        </section>
      )}

      {others.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold">Övriga samtal</h2>
          <div className="mt-4 overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-stone-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Fil</th>
                  <th className="px-4 py-2 font-medium">Uppladdad</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  <th className="px-4 py-2 text-right font-medium">Poäng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {others.map((call) => (
                  <tr key={call.id}>
                    <td className="max-w-xs truncate px-4 py-2">
                      <Link href={`/calls/${call.id}`} className="hover:underline">
                        {call.file_name}
                      </Link>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap text-stone-500">
                      {formatDate(call.created_at)}
                    </td>
                    <td className="px-4 py-2">
                      {call.status === 'failed' ? (
                        <span className="text-red-700" title={call.error ?? ''}>
                          {STATUS_LABELS.failed}
                        </span>
                      ) : call.status === 'done' ? (
                        <span className="text-stone-500">Inget lead</span>
                      ) : (
                        STATUS_LABELS[call.status]
                      )}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {call.score ?? '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

function LeadCard({ call }: { call: CallRow }) {
  const analysis = call.analysis
  const who =
    [analysis?.customer_name, analysis?.company].filter(Boolean).join(', ') ||
    call.file_name
  const signalTypes = [...new Set(analysis?.signals.map((s) => s.type) ?? [])]

  return (
    <li className="rounded-xl border border-stone-200 bg-white p-5">
      <div className="flex items-start gap-4">
        <ScoreBadge score={call.score} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <Link
              href={`/calls/${call.id}`}
              className="truncate font-semibold hover:underline"
            >
              {who}
            </Link>
            {call.lead_status === 'new' ? (
              <LeadStatusSelect id={call.id} value={call.lead_status} />
            ) : (
              <span className="text-sm text-stone-500">
                {LEAD_STATUS_LABELS[call.lead_status]}
              </span>
            )}
          </div>

          {signalTypes.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {signalTypes.map((type) => (
                <span
                  key={type}
                  className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-700"
                >
                  {SIGNAL_LABELS[type] ?? type}
                </span>
              ))}
            </div>
          )}

          <p className="mt-3 text-sm text-stone-700">{analysis?.why_lead}</p>

          {analysis?.suggested_opener && (
            <p className="mt-3 border-l-2 border-emerald-600 pl-3 text-sm">
              <span className="block text-xs font-medium tracking-wide text-stone-500 uppercase">
                Öppna med
              </span>
              {analysis.suggested_opener}
            </p>
          )}
        </div>
      </div>
    </li>
  )
}
