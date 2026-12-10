import 'server-only'
import { randomBytes } from 'node:crypto'
import { isDemo } from '@/lib/data'
import { leakFlow } from '@/lib/insights/leak'
import { createAdminClient, isSupabaseConfigured } from '@/lib/supabase/admin'
import { userScope, type Scope } from '@/lib/tenant'
import type { CallRow } from '@/types'
import { DEMO_AUDIT_ID, DEMO_SHARE_TOKEN, demoAudit, demoAuditCalls } from './demo'
import { buildAuditReport, type AuditCall, type AuditReport } from './report'
import type { Audit, AuditCallProgress, AuditStatus, AuditSummary } from './types'

/**
 * Läsning och skrivning av samtalsrevisioner. Allt gäller en organisation,
 * som i data.ts: utan scope används den inloggade användarens klient (RLS).
 * Delningslänken läses med serverklienten, som alltid filtrerar på org_id.
 */

const AUDIT_COLUMNS = 'id, name, status, created_by, share_token, created_at, finished_at'
// Samma kolumner som samtalslistan, plus samtalsmåtten för talandelen. Transkripten behövs inte.
const CALL_COLUMNS =
  'id, created_at, file_name, storage_path, status, error, language, duration_seconds, analysis, score, is_lead, lead_status, source, external_id, seller_name, seller_email, customer_phone, deal_value, lead_status_changed_at, crm_ref, voice_metrics'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isAuditId = (id: string) => id === DEMO_AUDIT_ID || UUID.test(id)

const scoped = async (scope?: Scope) => scope ?? (await userScope())

/** En slumpad text för delningslänken, 32 tecken. */
export const newShareToken = () => randomBytes(24).toString('base64url')

export async function listAudits(scope?: Scope): Promise<AuditSummary[]> {
  if (isDemo()) {
    const calls = demoAuditCalls()
    return [
      { ...demoAudit(), calls: calls.length, analysed: calls.length, found: leakFlow(calls).total, example: true },
    ]
  }
  const { db, orgId } = await scoped(scope)
  const { data, error } = await db
    .from('audits')
    .select(AUDIT_COLUMNS)
    .eq('org_id', orgId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw new Error(`Kunde inte läsa revisionerna: ${error.message}`)
  const audits = (data ?? []) as Audit[]
  if (!audits.length) return []

  const { data: rows, error: callError } = await db
    .from('calls')
    .select('audit_id, id, created_at, file_name, status, analysis, score, is_lead, lead_status, deal_value, lead_status_changed_at')
    .eq('org_id', orgId)
    .in(
      'audit_id',
      audits.map((a) => a.id),
    )
    .limit(5000)
  if (callError) throw new Error(`Kunde inte läsa revisionernas samtal: ${callError.message}`)
  const byAudit = new Map<string, CallRow[]>()
  for (const r of (rows ?? []) as (CallRow & { audit_id: string })[]) {
    byAudit.set(r.audit_id, [...(byAudit.get(r.audit_id) ?? []), r])
  }
  return audits.map((a) => {
    const calls = byAudit.get(a.id) ?? []
    return {
      ...a,
      calls: calls.length,
      analysed: calls.filter((c) => c.status === 'done').length,
      found: leakFlow(calls).total,
      example: false,
    }
  })
}

async function readAudit(db: Scope['db'], orgId: string, where: { id: string } | { share_token: string }) {
  const [column, value] = 'id' in where ? ['id', where.id] : ['share_token', where.share_token]
  const { data } = await db.from('audits').select(AUDIT_COLUMNS).eq(column, value).eq('org_id', orgId).maybeSingle()
  return data as Audit | null
}

async function readCalls(db: Scope['db'], orgId: string, auditId: string): Promise<AuditCall[]> {
  const { data, error } = await db
    .from('calls')
    .select(CALL_COLUMNS)
    .eq('org_id', orgId)
    .eq('audit_id', auditId)
    .order('created_at', { ascending: true })
    .limit(500)
  if (error) throw new Error(`Kunde inte läsa revisionens samtal: ${error.message}`)
  return (data ?? []) as AuditCall[]
}

/** Rapporten för en revision i den egna organisationen, eller null. */
export async function getAuditReport(id: string, scope?: Scope): Promise<AuditReport | null> {
  if (isDemo()) return id === DEMO_AUDIT_ID ? buildAuditReport(demoAudit(), demoAuditCalls(), { example: true }) : null
  if (!UUID.test(id)) return null
  const { db, orgId } = await scoped(scope)
  const audit = await readAudit(db, orgId, { id })
  if (!audit) return null
  return buildAuditReport(audit, await readCalls(db, orgId, audit.id))
}

/**
 * Rapporten bakom en delningslänk, utan inloggning. Serverklienten går förbi
 * RLS, så revisionen slås upp på sin token och samtalen filtreras på dess org_id.
 */
export async function getSharedAuditReport(token: string): Promise<AuditReport | null> {
  // Exempelrapporten går att visa i alla lägen, till exempel från sajten.
  // Riktiga länkar har minst 20 tecken, så "demo" krockar aldrig med en sådan.
  if (token === DEMO_SHARE_TOKEN) return buildAuditReport(demoAudit(), demoAuditCalls(), { example: true })
  if (isDemo()) return null
  if (!isSupabaseConfigured() || token.length < 20 || token.length > 100) return null
  const db = createAdminClient()
  const { data } = await db.from('audits').select(`${AUDIT_COLUMNS}, org_id`).eq('share_token', token).maybeSingle()
  if (!data) return null
  const { org_id: orgId, ...audit } = data as Audit & { org_id: string }
  return buildAuditReport(audit, await readCalls(db, orgId, audit.id))
}

/** Samtalens läge under uppladdningen. */
export async function getAuditProgress(id: string, scope: Scope): Promise<{ status: AuditStatus; calls: AuditCallProgress[] } | null> {
  const audit = await readAudit(scope.db, scope.orgId, { id })
  if (!audit) return null
  const { data } = await scope.db
    .from('calls')
    .select('id, file_name, status, error')
    .eq('org_id', scope.orgId)
    .eq('audit_id', id)
    .limit(500)
  return { status: audit.status, calls: (data ?? []) as AuditCallProgress[] }
}

/** Finns revisionen i organisationen? För uppladdningen, innan ett samtal knyts till den. */
export async function auditExists(id: string, scope: Scope) {
  if (!UUID.test(id)) return false
  return Boolean(await readAudit(scope.db, scope.orgId, { id }))
}
