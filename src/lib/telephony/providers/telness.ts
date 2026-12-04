import 'server-only'
import type { ParsedCall, TelephonyProvider } from '../types'
import { hmacHex, isHostAllowed, num, ownNumbers, pick, safeEqual, str, toDirection, toIso } from '../util'

/**
 * Telness. VÄNTAR PÅ BEKRÄFTELSE FRÅN TELNESS: det finns ingen publik
 * dokumentation av deras webhook eller API för inspelningar. Fältnamn,
 * signatur och inloggning är därför konfigurerbara (se docs/telefoni.md)
 * och standardvärdena nedan är antaganden, inte Telness format.
 */

type Field =
  | 'externalId'
  | 'recordingUrl'
  | 'from'
  | 'to'
  | 'direction'
  | 'startedAt'
  | 'durationSeconds'
  | 'agentEmail'
  | 'agentName'

/** Antagna sökvägar. Den första som har ett värde används. */
const DEFAULT_FIELDS: Record<Field, string[]> = {
  externalId: ['call_id', 'callId', 'id', 'call.id', 'uuid'],
  recordingUrl: ['recording_url', 'recordingUrl', 'recording.url', 'recording', 'url'],
  from: ['from', 'caller', 'a_number', 'call.from'],
  to: ['to', 'callee', 'b_number', 'call.to'],
  direction: ['direction', 'call.direction'],
  startedAt: ['started_at', 'startedAt', 'start_time', 'timestamp', 'call.started_at'],
  durationSeconds: ['duration', 'duration_seconds', 'call.duration'],
  agentEmail: ['agent_email', 'user.email', 'agent.email', 'email'],
  agentName: ['agent_name', 'user.name', 'agent.name'],
}

/**
 * TELNESS_FIELD_MAP är JSON som skriver över sökvägarna, t.ex.
 * {"externalId":"data.call.uuid","recordingUrl":"data.recording.href"}.
 */
function fieldMap(): Record<Field, string[]> {
  const raw = process.env.TELNESS_FIELD_MAP
  if (!raw) return DEFAULT_FIELDS
  try {
    const custom = JSON.parse(raw) as Partial<Record<Field, string | string[]>>
    const merged = { ...DEFAULT_FIELDS }
    for (const key of Object.keys(DEFAULT_FIELDS) as Field[]) {
      const v = custom[key]
      if (v) merged[key] = Array.isArray(v) ? v : [v]
    }
    return merged
  } catch {
    console.error('TELNESS_FIELD_MAP är inte giltig JSON, standardfälten används')
    return DEFAULT_FIELDS
  }
}

const first = (payload: unknown, paths: string[]) => {
  for (const p of paths) {
    const v = pick(payload, p)
    if (v !== undefined && v !== null && v !== '') return v
  }
  return undefined
}

/** Värdar som får Telness API-token när inspelningen hämtas. */
const recordingHosts = () =>
  (process.env.TELNESS_RECORDING_HOSTS ?? 'telness.se,telness.com')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean)

export const telness: TelephonyProvider = {
  id: 'telness',
  name: 'Telness',
  ignoreUnparsed: true,

  isConfigured: () =>
    Boolean(process.env.TELNESS_WEBHOOK_SECRET || process.env.TELNESS_SIGNING_SECRET),

  /**
   * Två sätt, beroende på vad Telness stöder:
   * 1. Delad hemlighet (TELNESS_WEBHOOK_SECRET) i huvudet TELNESS_SECRET_HEADER
   *    (standard Authorization, med eller utan "Bearer"), eller ?secret= i adressen.
   * 2. HMAC-SHA256 av kroppen (TELNESS_SIGNING_SECRET), hex, i huvudet
   *    TELNESS_SIGNATURE_HEADER (standard X-Telness-Signature). Prefix som
   *    "sha256=" tas bort.
   */
  verify(request, rawBody) {
    const signing = process.env.TELNESS_SIGNING_SECRET
    if (signing) {
      const header = process.env.TELNESS_SIGNATURE_HEADER ?? 'x-telness-signature'
      const given = (request.headers.get(header) ?? '').replace(/^sha256=/i, '').toLowerCase()
      if (safeEqual(given, hmacHex(signing, rawBody))) return true
    }
    const secret = process.env.TELNESS_WEBHOOK_SECRET
    if (!secret) return false
    const header = process.env.TELNESS_SECRET_HEADER ?? 'authorization'
    const given = (request.headers.get(header) ?? '').replace(/^Bearer\s+/i, '')
    return safeEqual(given, secret) || safeEqual(new URL(request.url).searchParams.get('secret'), secret)
  },

  parse(payload): ParsedCall | null {
    const map = fieldMap()
    const externalId = str(first(payload, map.externalId))
    const recordingUrl = str(first(payload, map.recordingUrl))
    if (!externalId || !recordingUrl) return null
    const from = str(first(payload, map.from))
    const to = str(first(payload, map.to))
    let direction = toDirection(first(payload, map.direction))
    if (direction === 'unknown') {
      const own = ownNumbers(process.env.TELNESS_NUMBERS)
      if (from && own.includes(from)) direction = 'outbound'
      else if (to && own.includes(to)) direction = 'inbound'
    }
    return {
      externalId,
      recordingUrl,
      from,
      to,
      direction,
      startedAt: toIso(first(payload, map.startedAt)),
      durationSeconds: num(first(payload, map.durationSeconds)),
      agentEmail: str(first(payload, map.agentEmail)),
      agentName: str(first(payload, map.agentName)),
    }
  },

  /** Skickar TELNESS_API_TOKEN som Bearer, men bara till Telness egna värdar. */
  async fetchRecording(url) {
    const token = process.env.TELNESS_API_TOKEN
    if (!token || !isHostAllowed(url, recordingHosts())) return fetch(url)
    return fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  },

  // listRecent saknas tills Telness bekräftat ett API för att lista inspelningar.
}
