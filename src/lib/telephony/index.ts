import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { externalKey, ingestCall, MAX_RECORDING_BYTES } from './ingest'
import { elks } from './providers/elks'
import { generic } from './providers/generic'
import { resolveWebhookOrg } from './org'
import { telness } from './providers/telness'
import { twilio } from './providers/twilio'
import type { TelephonyProvider } from './types'
import { parseBody } from './util'

export type { CallDirection, ParsedCall, TelephonyProvider } from './types'
export type { IngestResult } from './ingest'
export { ingestCall, MAX_RECORDING_BYTES }

/** Alla operatörer med adapter, nycklade på id (samma som i webhookadressen). */
export const PROVIDERS: Record<string, TelephonyProvider> = {
  [telness.id]: telness,
  [elks.id]: elks,
  [twilio.id]: twilio,
  [generic.id]: generic,
}

/** Lista för gränssnittet. Operatörer utan adapter visas som "kommer snart". */
export const TELEPHONY_PROVIDERS: ReadonlyArray<{ id: string; name: string; available: boolean }> = [
  ...Object.values(PROVIDERS).map((p) => ({ id: p.id, name: p.name, available: true })),
  { id: 'telavox', name: 'Telavox', available: false },
  { id: 'aircall', name: 'Aircall', available: false },
  { id: 'teams', name: 'Microsoft Teams', available: false },
]

export function getProvider(id: string | null | undefined): TelephonyProvider | null {
  if (!id) return null
  return Object.hasOwn(PROVIDERS, id) ? PROVIDERS[id] : null
}

/** Operatören som TELEPHONY_PROVIDER pekar ut. Standard är den allmänna webhooken. */
export function defaultProvider(): TelephonyProvider {
  return getProvider(process.env.TELEPHONY_PROVIDER?.trim().toLowerCase()) ?? generic
}

export interface TelephonyStatus {
  provider: string
  name: string
  connected: boolean
  webhookPath: string
}

/** Status för den valda operatören, för gränssnittet. */
export function telephonyStatus(): TelephonyStatus {
  const p = defaultProvider()
  return {
    provider: p.id,
    name: p.name,
    connected: p.isConfigured(),
    webhookPath: `/api/telephony/${p.id}`,
  }
}

/** Status för alla operatörer med adapter. */
export function telephonyStatusAll(): TelephonyStatus[] {
  return Object.values(PROVIDERS).map((p) => ({
    provider: p.id,
    name: p.name,
    connected: p.isConfigured(),
    webhookPath: `/api/telephony/${p.id}`,
  }))
}

export interface WebhookResult {
  status: number
  body: Record<string, unknown>
}

/**
 * Tar emot ett webhookanrop från operatören: organisation, kontroll, tolkning
 * och inläsning. Organisationen bestäms av resolveWebhookOrg. För den allmänna
 * webhooken ersätter organisationens nyckel den gemensamma hemligheten; övriga
 * operatörer kontrollerar dessutom sin egen signatur.
 */
export async function handleWebhook(provider: TelephonyProvider, request: Request): Promise<WebhookResult> {
  const org = await resolveWebhookOrg(request)
  if (org.status === 'error') return { status: org.httpStatus, body: { error: org.error } }
  const rawBody = await request.text()
  const verified = (provider.id === generic.id && org.viaKey) || (await provider.verify(request, rawBody))
  if (!verified) {
    return { status: 401, body: { error: 'Obehörig' } }
  }
  const payload = parseBody(rawBody, request.headers.get('content-type'))
  if (!payload) return { status: 400, body: { error: 'Kroppen kunde inte tolkas' } }

  const parsed = provider.parse(payload)
  if (!parsed) {
    return provider.ignoreUnparsed
      ? { status: 202, body: { ignored: true } }
      : { status: 400, body: { error: 'external_id och recording_url krävs' } }
  }

  const result = await ingestCall(provider, parsed, org.orgId)
  if (result.status === 'error') return { status: result.httpStatus, body: { error: result.error } }
  if (result.status === 'duplicate') return { status: 200, body: { id: result.id, duplicate: true } }
  return { status: 202, body: { id: result.id } }
}

export interface PollResult {
  provider: string
  supported: boolean
  found: number
  created: string[]
  duplicates: number
  skipped: number
  errors: string[]
}

/**
 * Hämtar nya inspelningar för operatörer som kan lista dem (46elks, Twilio).
 * Fönstret styrs av TELEPHONY_POLL_HOURS (standard 24) och antalet nya samtal
 * per körning av TELEPHONY_POLL_LIMIT (standard 5), eftersom varje samtal
 * transkriberas och analyseras inom samma tidsgräns. Samtalen läggs i orgId.
 */
export async function pollRecent(providerOrId: TelephonyProvider | string, orgId: string): Promise<PollResult> {
  const provider = typeof providerOrId === 'string' ? getProvider(providerOrId) : providerOrId
  const result: PollResult = {
    provider: provider?.id ?? String(providerOrId),
    supported: Boolean(provider?.listRecent),
    found: 0,
    created: [],
    duplicates: 0,
    skipped: 0,
    errors: [],
  }
  if (!provider?.listRecent) return result

  const hours = Number(process.env.TELEPHONY_POLL_HOURS) || 24
  const limit = Number(process.env.TELEPHONY_POLL_LIMIT) || 5
  const since = new Date(Date.now() - hours * 60 * 60 * 1000)

  let calls
  try {
    calls = await provider.listRecent(since)
  } catch (err) {
    result.errors.push(err instanceof Error ? err.message : String(err))
    return result
  }
  result.found = calls.length
  if (calls.length === 0) return result

  const supabase = createAdminClient()
  const keys = calls.map((c) => externalKey(provider.id, c.externalId))
  const { data: existing } = await supabase.from('calls').select('external_id').eq('org_id', orgId).in('external_id', keys)
  const known = new Set((existing ?? []).map((r) => r.external_id as string))
  const fresh = calls.filter((c) => !known.has(externalKey(provider.id, c.externalId)))
  result.duplicates = calls.length - fresh.length
  result.skipped = Math.max(0, fresh.length - limit)

  for (const call of fresh.slice(0, limit)) {
    const r = await ingestCall(provider, call, orgId)
    if (r.status === 'created') result.created.push(r.id)
    else if (r.status === 'duplicate') result.duplicates++
    else result.errors.push(`${call.externalId}: ${r.error}`)
  }
  return result
}
