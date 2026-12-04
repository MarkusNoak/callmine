import 'server-only'
import type { ParsedCall, TelephonyProvider } from '../types'
import { num, safeEqual, str, toDirection, toIso } from '../util'

/**
 * Allmän webhook för valfri växel, t.ex. via Zapier eller Make. Hemligheten
 * TELEPHONY_WEBHOOK_SECRET skickas som "Authorization: Bearer <hemlighet>"
 * eller i huvudet "X-Callmine-Secret".
 */
export const generic: TelephonyProvider = {
  id: 'generic',
  name: 'Webhook (alla operatörer)',

  isConfigured: () => Boolean(process.env.TELEPHONY_WEBHOOK_SECRET),

  verify(request) {
    const secret = process.env.TELEPHONY_WEBHOOK_SECRET
    if (!secret) return false
    const bearer = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    return safeEqual(bearer, secret) || safeEqual(request.headers.get('x-callmine-secret'), secret)
  },

  parse(b): ParsedCall | null {
    const externalId = str(b.external_id)
    const recordingUrl = str(b.recording_url)
    if (!externalId || !recordingUrl) return null
    const direction = toDirection(b.direction)
    const customer = str(b.customer_phone)
    return {
      externalId,
      recordingUrl,
      // customer_phone är det äldre fältet. Det läggs på kundens sida av samtalet.
      from: str(b.from) ?? (direction === 'outbound' ? null : customer),
      to: str(b.to) ?? (direction === 'outbound' ? customer : null),
      direction,
      startedAt: toIso(b.started_at),
      durationSeconds: num(b.duration_seconds),
      agentEmail: str(b.agent_email) ?? str(b.seller_email),
      agentName: str(b.agent_name) ?? str(b.seller_name),
    }
  },
}
