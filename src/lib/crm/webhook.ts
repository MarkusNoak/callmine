import 'server-only'
import { createHmac, randomUUID } from 'node:crypto'
import type { CrmAdapter, CrmCallLog, CrmDeal, CrmQuoteInput, CrmQuoteResult, CrmResult } from './types'

/** Händelser som skickas till webhooken. */
export type CrmWebhookEvent = 'call.logged' | 'quote.created'

/** Kuvertet som varje anrop har. Versionen höjs bara vid brytande ändringar. */
export interface CrmWebhookPayload<T> {
  event: CrmWebhookEvent
  version: 1
  id: string
  sentAt: string
  source: 'callmine'
  data: T
}

/** Svaret som webhooken får skicka tillbaka (allt valfritt). */
interface WebhookReply {
  ref?: string | null
  id?: string | null
  url?: string | null
  summary?: string | null
  signable?: boolean
}

/**
 * Generisk webhook (CRM_WEBHOOK_URL): skickar en JSON-händelse per åtgärd, så
 * att vilket CRM som helst kan kopplas via Zapier, Make, n8n eller egen kod.
 * Med CRM_WEBHOOK_SECRET signeras kroppen med HMAC-SHA256 i X-Callmine-Signature.
 */
export function createWebhookAdapter(url: string, secret?: string): CrmAdapter {
  async function send<T>(event: CrmWebhookEvent, data: T): Promise<WebhookReply> {
    const payload: CrmWebhookPayload<T> = {
      event,
      version: 1,
      id: randomUUID(),
      sentAt: new Date().toISOString(),
      source: 'callmine',
      data,
    }
    const body = JSON.stringify(payload)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'Callmine-Webhook/1',
      'X-Callmine-Event': event,
    }
    if (secret) headers['X-Callmine-Signature'] = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`
    const res = await fetch(url, { method: 'POST', headers, body })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`Webhooken svarade ${res.status}: ${text.slice(0, 300)}`)
    }
    // Zapier/Make svarar ofta med något annat än JSON; då används standardvärden.
    try {
      const json = (await res.json()) as unknown
      return json && typeof json === 'object' ? (json as WebhookReply) : {}
    } catch {
      return {}
    }
  }

  return {
    id: 'webhook',
    name: 'Webhook',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const reply = await send('call.logged', { call: log, deal })
      return {
        ref: reply.ref ?? null,
        url: reply.url ?? null,
        summary:
          reply.summary ??
          (deal
            ? `Skickade samtalet och affären ${deal.name} (${deal.amount.toLocaleString('sv-SE')} kr) till CRM-webhooken.`
            : 'Skickade samtalet till CRM-webhooken.'),
      }
    },
    async createQuote(input: CrmQuoteInput): Promise<CrmQuoteResult> {
      const total = input.lines.reduce((s, l) => s + l.qty * l.price, 0)
      const reply = await send('quote.created', { quote: { ...input, total } })
      return {
        id: reply.id ?? reply.ref ?? `webhook:${Date.now()}`,
        url: reply.url ?? null,
        signable: reply.signable ?? false,
      }
    },
  }
}
