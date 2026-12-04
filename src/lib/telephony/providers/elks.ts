import 'server-only'
import type { CallDirection, ParsedCall, TelephonyProvider } from '../types'
import { basicAuth, isHostAllowed, num, ownNumbers, safeEqual, str, toIso } from '../util'

const API = 'https://api.46elks.com/a1'
const HOSTS = ['46elks.com', '46elks.se']

const auth = () => {
  const user = process.env.ELKS_API_USERNAME
  const pass = process.env.ELKS_API_PASSWORD
  return user && pass ? basicAuth(user, pass) : null
}

/** 46elks anger inte riktning i inspelningsanropet. Den räknas ut från våra nummer. */
function direction(from: string | null, to: string | null): CallDirection {
  const own = ownNumbers(process.env.ELKS_NUMBERS)
  if (from && own.includes(from)) return 'outbound'
  if (to && own.includes(to)) return 'inbound'
  return 'unknown'
}

/** Inspelningens id ur wav-adressen, så att webhook och hämtning ger samma id. */
const recordingId = (wav: string) => wav.match(/\/recordings\/([^/.?]+)\.wav/)?.[1] ?? null

/**
 * 46elks. Inspelning slås på med "recordcall" i samtalsflödet. När samtalet
 * är slut postar 46elks callid, created, duration, wav, from och to till
 * adressen. 46elks signerar inte anrop, så hemligheten ligger i adressen:
 * /api/telephony/46elks?secret=<ELKS_WEBHOOK_SECRET>.
 */
export const elks: TelephonyProvider = {
  id: '46elks',
  name: '46elks',
  ignoreUnparsed: true,

  isConfigured: () =>
    Boolean(process.env.ELKS_WEBHOOK_SECRET && process.env.ELKS_API_USERNAME && process.env.ELKS_API_PASSWORD),

  verify(request) {
    const secret = process.env.ELKS_WEBHOOK_SECRET
    if (!secret) return false
    return safeEqual(new URL(request.url).searchParams.get('secret'), secret)
  },

  parse(b): ParsedCall | null {
    const wav = str(b.wav)
    const callId = str(b.callid) ?? str(b.id)
    if (!wav || !callId) return null
    const from = str(b.from)
    const to = str(b.to)
    return {
      externalId: recordingId(wav) ?? callId,
      recordingUrl: wav,
      from,
      to,
      direction: direction(from, to),
      startedAt: toIso(b.created),
      durationSeconds: num(b.duration),
      meta: { callId },
    }
  },

  async fetchRecording(url) {
    const header = auth()
    // Inloggningen skickas bara till 46elks egna adresser.
    if (!header || !isHostAllowed(url, HOSTS)) return fetch(url)
    return fetch(url, { headers: { Authorization: header } })
  },

  async listRecent(since) {
    const header = auth()
    if (!header) throw new Error('ELKS_API_USERNAME och ELKS_API_PASSWORD saknas')
    // "end" betyder i 46elks API "inspelningar efter denna tidpunkt".
    const params = new URLSearchParams({
      end: since.toISOString().replace('Z', ''),
      limit: '100',
    })
    const res = await fetch(`${API}/recordings?${params}`, { headers: { Authorization: header } })
    if (!res.ok) throw new Error(`46elks svarade ${res.status}`)
    const body = (await res.json()) as { data?: Array<Record<string, unknown>> }
    return (body.data ?? []).flatMap((r) => {
      const id = str(r.id)
      if (!id) return []
      const call: ParsedCall = {
        externalId: id,
        recordingUrl: str(r.wav) ?? `${API}/recordings/${id}.wav`,
        from: str(r.from),
        to: str(r.to),
        direction: direction(str(r.from), str(r.to)),
        startedAt: toIso(r.created),
        durationSeconds: num(r.duration),
      }
      return [call]
    })
  },
}
