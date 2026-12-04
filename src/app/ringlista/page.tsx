import { connection } from 'next/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { customerOf, LeadTable } from '@/components/calls/lead-table'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { Pill } from '@/components/ui/tag'
import Link from 'next/link'
import { isReady, listCalls } from '@/lib/data'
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

  return (
    <div className="space-y-3.5">
      <AutoRefresh active={processing} />
      <PageHead title="Ringlista" lede="Samtalen där en affär missades, sorterade på hur sannolikt ett nytt samtal ger resultat." />

      <section className="card overflow-hidden">
        <div className="flex items-baseline justify-between px-5 pt-4 pb-3">
          <h2 className="text-[15px] font-medium">Att ringa</h2>
          <span className="text-xs text-muted">{open.length} leads</span>
        </div>
        {open.length ? (
          <LeadTable calls={open} />
        ) : (
          <p className="border-t border-line px-5 py-6 text-sm text-muted">Inga öppna leads just nu.</p>
        )}
      </section>

      {handled.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="px-5 pt-4 pb-3 text-[15px] font-medium">Hanterade</h2>
          <LeadTable calls={handled} showStatus />
        </section>
      )}

      {others.length > 0 && (
        <section className="card overflow-hidden">
          <h2 className="px-5 pt-4 pb-3 text-[15px] font-medium">Övriga samtal</h2>
          <ul>
            {others.map((c) => (
              <li key={c.id} className="grid grid-cols-[1fr_auto] items-center gap-3 border-t border-line px-5 py-3 text-[13px] sm:grid-cols-[1fr_140px_auto]">
                <Link href={`/calls/${c.id}`} className="truncate hover:underline">
                  {c.analysis ? customerOf(c) : c.file_name}
                </Link>
                <span className="hidden text-muted sm:block">{formatDate(c.created_at)}</span>
                {c.status === 'failed' ? (
                  <span title={c.error ?? ''}><Pill tone="bad">{STATUS_LABELS.failed}</Pill></span>
                ) : c.status === 'done' ? (
                  <Pill tone="muted">Inget lead</Pill>
                ) : (
                  <Pill tone="accent">{STATUS_LABELS[c.status]}</Pill>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
