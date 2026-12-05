import { connection } from 'next/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { customerOf, LeadTable } from '@/components/calls/lead-table'
import { EmptyState } from '@/components/ui/empty-state'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { Pill } from '@/components/ui/tag'
import Link from 'next/link'
import { isDemo, isReady, listCalls } from '@/lib/data'
import { BestTime } from '@/components/insights/best-time'
import { bestTime, mergeSlots, syntheticSlots, tallySlots } from '@/lib/insights/best-time'
import { PipelineMap } from '@/components/calls/pipeline-map'
import { formatDate, STATUS_LABELS } from '@/lib/utils'

export default async function CallList() {
  await connection()
  if (!isReady()) return <NotConfigured />

  const calls = await listCalls()
  const byScore = (a: { score: number | null }, b: { score: number | null }) => (b.score ?? 0) - (a.score ?? 0)
  const leads = calls.filter((c) => c.status === 'done' && c.is_lead)
  const open = leads.filter((c) => c.lead_status === 'new').sort(byScore)
  const handled = leads.filter((c) => c.lead_status !== 'new').sort(byScore)
  const others = calls.filter((c) => !(c.status === 'done' && c.is_lead))
  const processing = others.some((c) => c.status !== 'done' && c.status !== 'failed')
  // Demodatan är för tunn för en karta, så demoläget får ett påhittat kvartal ovanpå. Skarpt läge visar bara riktiga samtal.
  const slots = tallySlots(calls.filter((c) => c.status === 'done'))
  const timing = bestTime(isDemo() ? mergeSlots(slots, syntheticSlots()) : slots)

  const head = (
    <PageHead eyebrow="Ringlista" title="Affärerna som redan finns i samtalen" lede="Samtalen där en affär missades, sorterade på hur sannolikt ett nytt samtal ger resultat." />
  )

  if (calls.length === 0) {
    return (
      <div className="page-stack">
        <AutoRefresh active />
        {head}
        <EmptyState title="Ringlistan fylls av sig själv" firstRun>
          <p>
            Varje samtal där en affär missades hamnar här, med kunden, vad som sades och en färdig öppningsreplik. Listan sorteras
            på hur sannolikt det är att ett nytt samtal ger affär.
          </p>
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="page-stack">
      <AutoRefresh active={processing} />
      {head}

      <PipelineMap calls={calls} />

      <BestTime data={timing} synthetic={isDemo()} />

      <section className="card overflow-hidden">
        <div className="card-head">
          <h2 className="micro">Att ringa</h2>
          <span className="text-xs text-muted">{open.length} leads</span>
        </div>
        {open.length ? (
          <LeadTable calls={open} />
        ) : (
          <EmptyState inline title="Inga öppna leads just nu">
            Alla leads är hanterade. Nya samtal med missade affärer hamnar här, med det mest lovande överst.
          </EmptyState>
        )}
      </section>

      {handled.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="micro card-head">Hanterade</h2>
          <LeadTable calls={handled} showStatus />
        </section>
      )}

      {others.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="micro card-head">Övriga samtal</h2>
          <ul>
            {others.map((c) => (
              <li key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-3 border-t border-line px-6 py-3.5 text-[13.5px] sm:grid-cols-[1fr_150px_auto]">
                <Link href={`/calls/${c.id}`} className="truncate hover:underline">
                  {c.analysis ? customerOf(c) : c.file_name}
                </Link>
                <span className="hidden font-mono text-[12px] text-muted tabular-nums sm:block">{formatDate(c.created_at)}</span>
                {c.status === 'failed' ? (
                  <span title={c.error ?? ''}><Pill tone="bad">{STATUS_LABELS.failed}</Pill></span>
                ) : c.status === 'done' ? (
                  <Pill tone="muted">Inget lead</Pill>
                ) : (
                  <Pill tone="wait">{STATUS_LABELS[c.status]}</Pill>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
