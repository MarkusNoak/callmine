import 'server-only'
import { timingSafeEqual } from 'node:crypto'

/**
 * Inkommande samtal från en operatör. Formatet är appens eget, så att varje
 * operatör (Telness, Telavox, Aircall, Teams) eller en mellanhand som Zapier
 * kan översättas hit. En operatörsspecifik adapter lägger till sin egen
 * parsning ovanpå parseGenericCall.
 */
export interface IncomingCall {
  externalId: string
  recordingUrl: string
  sellerName: string | null
  sellerEmail: string | null
  customerPhone: string | null
  startedAt: string | null
}

export const TELEPHONY_PROVIDERS = [
  { id: 'generic', name: 'Webhook (alla operatörer)', available: true },
  { id: 'telness', name: 'Telness', available: false },
  { id: 'telavox', name: 'Telavox', available: false },
  { id: 'aircall', name: 'Aircall', available: false },
  { id: 'teams', name: 'Microsoft Teams', available: false },
] as const

export const MAX_RECORDING_BYTES = 200 * 1024 * 1024

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

export function parseGenericCall(body: unknown): IncomingCall | string {
  if (!body || typeof body !== 'object') return 'Kroppen måste vara JSON'
  const b = body as Record<string, unknown>
  const externalId = str(b.external_id)
  const recordingUrl = str(b.recording_url)
  if (!externalId) return 'external_id saknas'
  if (!recordingUrl) return 'recording_url saknas'
  try {
    if (new URL(recordingUrl).protocol !== 'https:') return 'recording_url måste vara https'
  } catch {
    return 'recording_url är ingen giltig adress'
  }
  return {
    externalId: externalId.slice(0, 200),
    recordingUrl,
    sellerName: str(b.seller_name),
    sellerEmail: str(b.seller_email)?.toLowerCase() ?? null,
    customerPhone: str(b.customer_phone),
    startedAt: str(b.started_at),
  }
}

/** Jämför webhook-hemligheten i konstant tid. */
export function isAuthorized(request: Request) {
  const secret = process.env.TELEPHONY_WEBHOOK_SECRET
  if (!secret) return false
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const a = Buffer.from(given)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}
