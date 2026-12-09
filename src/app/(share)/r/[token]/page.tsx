import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { AuditReportView } from '@/components/audit/audit-report'
import { pilotHref } from '@/lib/audit/contact'
import { getSharedAuditReport } from '@/lib/audit/data'

export const metadata: Metadata = { title: 'Samtalsrevision · Callmine' }

/**
 * Rapporten bakom en delningslänk. Ingen inloggning: token slås upp med
 * serverklienten, och sidan visar bara rapporten, utan länkar in i appen.
 */
export default async function SharedAudit({ params }: { params: Promise<{ token: string }> }) {
  await connection()
  const { token } = await params
  const report = await getSharedAuditReport(token)
  if (!report) notFound()
  return <AuditReportView report={report} shared contactHref={pilotHref(report.audit.name)} />
}
