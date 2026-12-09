import 'server-only'
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Analysis } from '@/lib/analyze'
import { customerKey, decodeKey } from '@/lib/customers'
import { DEMO_PRIVACY_LOG } from '@/lib/demo'
import { isDemo } from '@/lib/data'
import type { PrivacyAction } from '@/lib/privacy-options'
import { createAdminClient, RECORDINGS_BUCKET } from '@/lib/supabase/admin'
import { getTenant, getTenantOrNull, type Scope, type Tenant } from '@/lib/tenant'

/**
 * Gallring och radering på begäran (GDPR).
 *
 * Ljudfilerna raderas alltid via Storage-API:t med serverklienten, aldrig med
 * SQL: Supabase avråder från att radera i storage.objects direkt, eftersom
 * filen då blir kvar. Sökvägarna börjar med "<org_id>/", och bara sådana tas bort.
 * Raderna i databasen tas bort med anroparens klient (RLS) och filtreras på org_id.
 */

export interface PrivacyLogRow {
  id: string
  created_at: string
  action: PrivacyAction
  call_id: string | null
  actor: string | null
  details: Record<string, unknown>
}

export interface PrivacySettings {
  audioDays: number | null
  transcriptDays: number | null
  updatedAt: string | null
}

type Target = { id: string; storage_path: string | null }

const chunks = <T,>(list: T[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))

/** Raderar ljudfiler under organisationens mapp. Returnerar hur många som fanns och togs bort. */
async function removeAudio(orgId: string, paths: (string | null)[]): Promise<number> {
  const own = [...new Set(paths.filter((p): p is string => !!p && p.startsWith(`${orgId}/`)))]
  if (!own.length) return 0
  const storage = createAdminClient().storage.from(RECORDINGS_BUCKET)
  let removed = 0
  for (const part of chunks(own, 100)) {
    const { data, error } = await storage.remove(part)
    if (error) throw new Error(`Kunde inte radera ljudfilerna: ${error.message}`)
    removed += data?.length ?? 0
  }
  return removed
}

export async function logPrivacy(
  db: SupabaseClient,
  row: { orgId: string; action: PrivacyAction; callId?: string | null; actor?: string | null; details?: Record<string, unknown> },
) {
  const { error } = await db.from('privacy_log').insert({
    org_id: row.orgId,
    action: row.action,
    call_id: row.callId ?? null,
    actor: row.actor ?? null,
    details: row.details ?? {},
  })
  if (error) console.error('Kunde inte skriva till privacy_log:', error.message)
}

/**
 * Tar bort samtalen helt: ljudet först, sedan prospekt som skapats ur dem och
 * till sist raderna. Agenternas körningar, automationernas körningar och
 * återkopplingen försvinner med samtalet (on delete cascade).
 */
async function deleteTargets(scope: Scope, targets: Target[]) {
  const audio = await removeAudio(scope.orgId, targets.map((t) => t.storage_path))
  const ids = targets.map((t) => t.id)
  for (const part of chunks(ids, 200)) {
    const { error: prospectError } = await scope.db.from('prospects').delete().eq('org_id', scope.orgId).in('from_call_id', part)
    if (prospectError) throw new Error(`Kunde inte radera prospekten: ${prospectError.message}`)
    const { error } = await scope.db.from('calls').delete().eq('org_id', scope.orgId).in('id', part)
    if (error) throw new Error(`Kunde inte radera samtalen: ${error.message}`)
  }
  return { calls: ids.length, audio }
}

export type DeleteResult = { ok: true; calls: number; audio: number } | { ok: false; status: number; error: string }

const adminOnly: DeleteResult = { ok: false, status: 403, error: 'Bara administratörer kan radera.' }

/** Raderar ett samtal i administratörens organisation. */
export async function deleteCall(t: Tenant, id: string): Promise<DeleteResult> {
  if (t.org.role !== 'admin') return adminOnly
  const scope = { db: t.db, orgId: t.org.id }
  const { data, error } = await t.db.from('calls').select('id, storage_path').eq('org_id', scope.orgId).eq('id', id).maybeSingle()
  if (error && error.code !== '22P02') return { ok: false, status: 500, error: error.message }
  if (!data) return { ok: false, status: 404, error: 'Samtalet hittades inte.' }
  const done = await deleteTargets(scope, [data as Target])
  await logPrivacy(t.db, { orgId: scope.orgId, action: 'delete_call', callId: id, actor: t.user.id, details: { audio_files: done.audio } })
  return { ok: true, ...done }
}

type KeyRow = Target & { created_at: string; customer_phone: string | null; company: string | null; customer_name: string | null }

/**
 * Alla samtal i organisationen med kundnyckeln, oavsett status, och kundens namn.
 * Läser bara de fält som nyckeln bygger på, sida för sida.
 */
export async function findCustomerCalls(scope: Scope, rawKey: string) {
  const key = decodeKey(rawKey)
  const matches: KeyRow[] = []
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await scope.db
      .from('calls')
      .select('id, created_at, storage_path, customer_phone, company:analysis->>company, customer_name:analysis->>customer_name')
      .eq('org_id', scope.orgId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw new Error(`Kunde inte läsa samtalen: ${error.message}`)
    const rows = (data ?? []) as unknown as KeyRow[]
    for (const r of rows) {
      const analysis = (r.company || r.customer_name ? { company: r.company, customer_name: r.customer_name } : null) as Analysis | null
      if (customerKey({ analysis, customer_phone: r.customer_phone }) === key) matches.push(r)
    }
    if (rows.length < PAGE) break
  }
  const name = matches.find((r) => r.company)?.company ?? matches.find((r) => r.customer_name)?.customer_name ?? matches.find((r) => r.customer_phone)?.customer_phone ?? null
  return { key, name, calls: matches }
}

/** Kort, icke-återskapbart kännetecken för kundnyckeln, så att loggen inte sparar namnet. */
const keyHash = (key: string) => createHash('sha256').update(key).digest('hex').slice(0, 16)

/** Raderar allt om en kund: alla samtal med kundnyckeln, deras ljud och allt som hänger på dem. */
export async function deleteCustomer(t: Tenant, rawKey: string, confirmed: (name: string | null) => boolean): Promise<DeleteResult> {
  if (t.org.role !== 'admin') return adminOnly
  const scope = { db: t.db, orgId: t.org.id }
  const found = await findCustomerCalls(scope, rawKey)
  if (!found.calls.length) return { ok: false, status: 404, error: 'Kunden hittades inte.' }
  if (!confirmed(found.name)) return { ok: false, status: 400, error: 'Skriv kundens namn eller RADERA för att bekräfta.' }
  const done = await deleteTargets(scope, found.calls)
  await logPrivacy(t.db, {
    orgId: scope.orgId,
    action: 'delete_customer',
    actor: t.user.id,
    details: { calls: done.calls, audio_files: done.audio, key_hash: keyHash(found.key) },
  })
  return { ok: true, ...done }
}

/** Sparar gallringstiderna. Bara administratörer. */
export async function updateRetention(t: Tenant, audioDays: number | null, transcriptDays: number | null) {
  if (t.org.role !== 'admin') return { ok: false as const, status: 403, error: 'Bara administratörer kan ändra gallringen.' }
  const { error } = await t.db
    .from('orgs')
    .update({ audio_retention_days: audioDays, transcript_retention_days: transcriptDays, retention_updated_at: new Date().toISOString() })
    .eq('id', t.org.id)
  if (error) return { ok: false as const, status: 500, error: error.message }
  await logPrivacy(t.db, {
    orgId: t.org.id,
    action: 'retention_changed',
    actor: t.user.id,
    details: { audio_retention_days: audioDays, transcript_retention_days: transcriptDays },
  })
  return { ok: true as const }
}

/**
 * Den schemalagda gallringen. Raderar utgångna ljudfiler via Storage-API:t och
 * låter sedan purge_expired() nollställa sökvägarna, tömma gamla transkript och logga.
 * Utan org: alla organisationer.
 */
export async function runRetention(org: string | null = null) {
  const db = createAdminClient()
  const removed: Record<string, number> = {}
  const errors: Record<string, string> = {}
  // Högst fem omgångar per körning; resten tas nästa natt.
  for (let round = 0; round < 5; round++) {
    const { data, error } = await db.rpc('expired_audio', { org, max_rows: 1000 })
    if (error) throw new Error(`Kunde inte läsa vad som ska gallras: ${error.message}`)
    const rows = (data ?? []) as { org_id: string; call_id: string; storage_path: string }[]
    const byOrg = new Map<string, string[]>()
    for (const r of rows) {
      if (errors[r.org_id]) continue
      byOrg.set(r.org_id, [...(byOrg.get(r.org_id) ?? []), r.storage_path])
    }
    if (!byOrg.size) break
    for (const [orgId, paths] of byOrg) {
      try {
        removed[orgId] = (removed[orgId] ?? 0) + (await removeAudio(orgId, paths))
      } catch (err) {
        errors[orgId] = err instanceof Error ? err.message : 'Okänt fel'
      }
    }
    // Nollställer sökvägarna för filerna som nu är borta, så att nästa omgång får nya rader.
    const { error: purgeError } = await db.rpc('purge_expired', { org })
    if (purgeError) throw new Error(`Gallringen misslyckades: ${purgeError.message}`)
    if (rows.length < 1000) break
  }
  // Transkripten (och ljud utan fil) gallras även när inga filer fanns att radera.
  const { data: summary, error } = await db.rpc('purge_expired', { org })
  if (error) throw new Error(`Gallringen misslyckades: ${error.message}`)
  return { removedFiles: removed, purged: summary as Record<string, unknown>, errors }
}

const DEFAULT_SETTINGS: PrivacySettings = { audioDays: 30, transcriptDays: null, updatedAt: null }

/** Det som sidan /integritet visar. */
export async function loadPrivacy(): Promise<{
  isAdmin: boolean
  settings: PrivacySettings
  log: (PrivacyLogRow & { actorEmail: string | null })[]
}> {
  if (isDemo()) {
    return { isAdmin: true, settings: DEFAULT_SETTINGS, log: DEMO_PRIVACY_LOG }
  }
  const t = await getTenant()
  const [org, log, members] = await Promise.all([
    t.db.from('orgs').select('audio_retention_days, transcript_retention_days, retention_updated_at').eq('id', t.org.id).maybeSingle(),
    t.db.from('privacy_log').select('id, created_at, action, call_id, actor, details').eq('org_id', t.org.id).order('created_at', { ascending: false }).limit(20),
    t.db.from('memberships').select('user_id, email').eq('org_id', t.org.id),
  ])
  const emails = new Map((members.data ?? []).map((m) => [m.user_id as string, (m.email as string | null) ?? null]))
  const o = org.data as { audio_retention_days: number | null; transcript_retention_days: number | null; retention_updated_at: string | null } | null
  return {
    isAdmin: t.org.role === 'admin',
    settings: o ? { audioDays: o.audio_retention_days, transcriptDays: o.transcript_retention_days, updatedAt: o.retention_updated_at } : DEFAULT_SETTINGS,
    log: ((log.data ?? []) as PrivacyLogRow[]).map((r) => ({ ...r, actorEmail: r.actor ? (emails.get(r.actor) ?? null) : null })),
  }
}

/** Om den inloggade får radera. I exempelläget: ja, men inget raderas. */
export async function canDelete() {
  if (isDemo()) return true
  return (await getTenantOrNull())?.org.role === 'admin'
}
