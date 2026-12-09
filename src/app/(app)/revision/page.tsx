import Link from 'next/link'
import { connection } from 'next/server'
import { EmptyState } from '@/components/ui/empty-state'
import { Icon } from '@/components/ui/icons'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { Pill } from '@/components/ui/tag'
import { listAudits } from '@/lib/audit/data'
import { AUDIT_STATUS_LABELS, type AuditSummary } from '@/lib/audit/types'
import { isReady } from '@/lib/data'
import { formatMoney } from '@/lib/utils'

const date = (iso: string) =>
  new Intl.DateTimeFormat('sv-SE', { dateStyle: 'medium', timeZone: 'Europe/Stockholm' }).format(new Date(iso))

const TONE = { collecting: 'muted', processing: 'wait', done: 'ok' } as const

export default async function Audits() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const audits = await listAudits()

  return (
    <div className="page-stack">
      <PageHead
        eyebrow="Samtalsrevision"
        title="Vad som gled iväg i samtalen"
        lede="Skicka in 30–50 inspelade säljsamtal. Callmine räknar ut hur mycket som glidit iväg, med kundens egna ord, och vilka kunder som ska ringas i dag."
      >
        {audits.length > 0 && (
          <Link href="/revision/ny" className="btn btn-primary">
            <Icon name="plus" size="sm" />
            Ny revision
          </Link>
        )}
      </PageHead>

      {audits.length === 0 ? (
        <EmptyState
          title="Gör en samtalsrevision"
          icon="upload"
          actions={
            <Link href="/revision/ny" className="btn btn-lg btn-primary">
              <Icon name="upload" size="sm" />
              Gör en samtalsrevision
            </Link>
          }
        >
          <p>
            Ladda upp upp till 50 inspelade säljsamtal på en gång. När de är analyserade får ni en rapport med kronorna som glidit
            iväg, de fem kunderna att ringa i dag och mönstren i samtalen. Rapporten går att skriva ut och dela med en länk.
          </p>
        </EmptyState>
      ) : (
        <section className="card overflow-hidden">
          <div className="card-head">
            <h2 className="micro">Revisioner</h2>
            <span className="meta">{audits.length === 1 ? 'En revision' : `${audits.length} revisioner`}</span>
          </div>
          <ul>
            {audits.map((a) => (
              <AuditRow key={a.id} a={a} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function AuditRow({ a }: { a: AuditSummary }) {
  return (
    <li className="relative border-t border-line px-6 py-5 transition-colors hover:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-3">
            <Link href={`/revision/${a.id}`} className="h-card truncate after:absolute after:inset-0">
              {a.name}
            </Link>
            {a.example && <span className="lf-example">Exempel</span>}
          </p>
          <p className="meta mt-1">
            {date(a.created_at)} · {a.calls === 1 ? 'ett samtal' : `${a.calls} samtal`}
            {a.analysed < a.calls ? `, ${a.analysed} analyserade` : ''}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Pill tone={TONE[a.status]}>{AUDIT_STATUS_LABELS[a.status]}</Pill>
          <div className="text-right">
            <p className="stat-label">Glidit iväg</p>
            <p className={`mt-1 text-[17px] tabular-nums ${a.found > 0 ? 'money' : 'text-muted'}`}>{formatMoney(a.found)}</p>
          </div>
        </div>
      </div>
    </li>
  )
}
