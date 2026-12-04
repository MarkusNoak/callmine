import 'server-only'
import { createHmac } from 'node:crypto'
import type { CallDirection, ParsedCall, TelephonyProvider } from '../types'
import { basicAuth, isHostAllowed, num, safeEqual, str, toIso } from '../util'

const API = 'https://api.twilio.com/2010-04-01'

const accountSid = () => process.env.TWILIO_ACCOUNT_SID ?? ''

/** API-nyckel används om den finns, annars konto-SID och auth token. */
const auth = () => {
  const user = process.env.TWILIO_API_KEY_SID || process.env.TWILIO_ACCOUNT_SID
  const pass = process.env.TWILIO_API_KEY_SECRET || process.env.TWILIO_AUTH_TOKEN
  return user && pass ? basicAuth(user, pass) : null
}

/**
 * Den publika adress Twilio anropade. Bakom en proxy stämmer inte request.url,
 * så TELEPHONY_PUBLIC_URL (t.ex. https://callmine.example.se) har företräde.
 */
function publicUrl(request: Request) {
  const url = new URL(request.url)
  const base = process.env.TELEPHONY_PUBLIC_URL?.replace(/\/$/, '')
  if (base) return `${base}${url.pathname}${url.search}`
  const proto = request.headers.get('x-forwarded-proto') ?? url.protocol.replace(':', '')
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? url.host
  return `${proto}://${host}${url.pathname}${url.search}`
}

/** Twilios signatur: HMAC-SHA1 av adressen följd av sorterade nyckel+värde, base64. */
export function twilioSignature(token: string, url: string, params: Record<string, string>) {
  const data = Object.keys(params)
    .sort()
    .reduce((acc, key) => acc + key + params[key], url)
  return createHmac('sha1', token).update(data).digest('base64')
}

const toDirection = (v: unknown): CallDirection => {
  const s = str(v) ?? ''
  if (s === 'inbound') return 'inbound'
  if (s.startsWith('outbound')) return 'outbound'
  return 'unknown'
}

async function api(path: string) {
  const header = auth()
  if (!header || !accountSid()) throw new Error('Twilios inloggningsuppgifter saknas')
  const res = await fetch(`${API}/Accounts/${accountSid()}${path}`, {
    headers: { Authorization: header },
  })
  if (!res.ok) throw new Error(`Twilio svarade ${res.status}`)
  return (await res.json()) as Record<string, unknown>
}

/**
 * Twilio. Sätt recordingStatusCallback till /api/telephony/twilio.
 * Anropet innehåller bara inspelningen, så nummer och riktning hämtas från
 * samtalet via API:t.
 */
export const twilio: TelephonyProvider = {
  id: 'twilio',
  name: 'Twilio',
  ignoreUnparsed: true,

  isConfigured: () => Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN),

  verify(request, rawBody) {
    const token = process.env.TWILIO_AUTH_TOKEN
    if (!token) return false
    const given = request.headers.get('x-twilio-signature')
    const params = Object.fromEntries(new URLSearchParams(rawBody))
    return safeEqual(given, twilioSignature(token, publicUrl(request), params))
  },

  parse(b): ParsedCall | null {
    if (str(b.RecordingStatus) !== 'completed') return null
    const sid = str(b.RecordingSid)
    const url = str(b.RecordingUrl)
    if (!sid || !url) return null
    return {
      externalId: sid,
      recordingUrl: `${url.replace(/\.(mp3|wav)$/, '')}.mp3`,
      from: null,
      to: null,
      direction: 'unknown',
      startedAt: toIso(b.RecordingStartTime),
      durationSeconds: num(b.RecordingDuration),
      meta: { callSid: str(b.CallSid) ?? '' },
    }
  },

  async fetchRecording(url) {
    const header = auth()
    if (!header || !isHostAllowed(url, ['api.twilio.com'])) return fetch(url)
    return fetch(url, { headers: { Authorization: header } })
  },

  async enrich(call) {
    const callSid = call.meta?.callSid
    if (!callSid) return call
    try {
      const c = await api(`/Calls/${encodeURIComponent(callSid)}.json`)
      return {
        ...call,
        from: str(c.from) ?? call.from,
        to: str(c.to) ?? call.to,
        direction: toDirection(c.direction),
        startedAt: toIso(c.start_time) ?? call.startedAt,
      }
    } catch (err) {
      console.error('Kunde inte hämta samtalet från Twilio:', err)
      return call
    }
  },

  async listRecent(since) {
    const params = new URLSearchParams({
      'DateCreated>': since.toISOString().slice(0, 10),
      PageSize: '100',
    })
    const body = await api(`/Recordings.json?${params}`)
    const recordings = (body.recordings ?? []) as Array<Record<string, unknown>>
    return recordings.flatMap((r) => {
      const sid = str(r.sid)
      if (!sid || str(r.status) !== 'completed') return []
      const call: ParsedCall = {
        externalId: sid,
        recordingUrl: `${API}/Accounts/${accountSid()}/Recordings/${sid}.mp3`,
        from: null,
        to: null,
        direction: 'unknown',
        startedAt: toIso(r.start_time) ?? toIso(r.date_created),
        durationSeconds: num(r.duration),
        meta: { callSid: str(r.call_sid) ?? '' },
      }
      return [call]
    })
  },
}
