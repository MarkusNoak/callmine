import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { AuditReportView } from '@/components/audit/audit-report'
import { NotConfigured } from '@/components/ui/page-head'
import { appOrigin } from '@/lib/auth'
import { pilotHref } from '@/lib/audit/contact'
import { getAuditReport, isAuditId } from '@/lib/audit/data'
import { isReady } from '@/lib/data'

export const metadata: Metadata = { title: 'Samtalsrevision · Callmine' }

export default async function AuditPage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  if (!isReady()) return <NotConfigured />
  const { id } = await params
  if (!isAuditId(id)) notFound()
  const report = await getAuditReport(id)
  if (!report) notFound()
  return (
    <AuditReportView
      report={report}
      contactHref={pilotHref(report.audit.name)}
      share={{ token: report.audit.share_token, origin: await appOrigin() }}
    />
  )
}
