import 'server-only'
import { jsonClient, quoteTotal, refId } from './http'
import type { CrmAdapter, CrmCallLog, CrmDeal, CrmQuoteContact, CrmQuoteInput, CrmQuoteResult, CrmResult } from './types'

type PdResponse<T> = { success: boolean; data: T }

/**
 * Pipedrive via personlig API-token (PIPEDRIVE_API_TOKEN). PIPEDRIVE_DOMAIN är
 * företagets underdomän (t.ex. "acme" för acme.pipedrive.com) och används för
 * API-anrop och länkar. API v1: persons, notes, deals, products.
 */
export function createPipedriveAdapter(token: string, domain?: string): CrmAdapter {
  const host = domain ? `https://${domain.replace(/\.pipedrive\.com$/, '')}.pipedrive.com` : 'https://api.pipedrive.com'
  const call = jsonClient('Pipedrive', `${host}/api/v1`, { 'x-api-token': token })
  const appHost = domain ? host : null

  async function findPerson(c: CrmQuoteContact): Promise<number | null> {
    const term = c.email ?? c.phone ?? c.name
    if (!term || term.length < 2) return null
    const field = c.email ? 'email' : c.phone ? 'phone' : 'name'
    const res = await call<PdResponse<{ items: { item: { id: number } }[] } | null>>(
      `/persons/search?term=${encodeURIComponent(term)}&fields=${field}&exact_match=true&limit=1`,
    )
    return res.data?.items[0]?.item.id ?? null
  }

  async function createPerson(c: CrmQuoteContact): Promise<number> {
    const res = await call<PdResponse<{ id: number }>>('/persons', {
      method: 'POST',
      body: JSON.stringify({
        name: c.name ?? c.company ?? 'Okänd kund',
        ...(c.phone ? { phone: [{ value: c.phone, primary: true }] } : {}),
        ...(c.email ? { email: [{ value: c.email, primary: true }] } : {}),
      }),
    })
    return res.data.id
  }

  async function createDeal(title: string, value: number, personId: number): Promise<number> {
    const res = await call<PdResponse<{ id: number }>>('/deals', {
      method: 'POST',
      body: JSON.stringify({
        title,
        value,
        currency: 'SEK',
        person_id: personId,
        ...(process.env.PIPEDRIVE_STAGE_ID ? { stage_id: Number(process.env.PIPEDRIVE_STAGE_ID) } : {}),
      }),
    })
    return res.data.id
  }

  /** Hittar en produkt på exakt namn eller skapar den. */
  async function productId(name: string, price: number): Promise<number> {
    const found = await call<PdResponse<{ items: { item: { id: number } }[] } | null>>(
      `/products/search?term=${encodeURIComponent(name)}&exact_match=true&limit=1`,
    )
    const id = found.data?.items[0]?.item.id
    if (id) return id
    const created = await call<PdResponse<{ id: number }>>('/products', {
      method: 'POST',
      body: JSON.stringify({ name, prices: [{ price, currency: 'SEK' }] }),
    })
    return created.data.id
  }

  const dealUrl = (id: number | string) => (appHost ? `${appHost}/deal/${id}` : null)
  const personUrl = (id: number | string) => (appHost ? `${appHost}/person/${id}` : null)

  return {
    id: 'pipedrive',
    name: 'Pipedrive',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const contact = { name: log.customerName, company: log.company, phone: log.phone }
      const personId = (await findPerson(contact)) ?? (await createPerson(contact))
      const dealId = deal && deal.amount > 0 ? await createDeal(deal.name, deal.amount, personId) : null

      await call('/notes', {
        method: 'POST',
        body: JSON.stringify({
          content: log.body.replace(/\n/g, '<br>'),
          person_id: personId,
          ...(dealId ? { deal_id: dealId } : {}),
        }),
      })
      if (dealId && deal?.basis) {
        await call('/notes', {
          method: 'POST',
          body: JSON.stringify({ content: `Värdet bygger på: ${deal.basis}`, deal_id: dealId }),
        })
      }

      return {
        ref: dealId ? `deal:${dealId}` : `person:${personId}`,
        url: dealId ? dealUrl(dealId) : personUrl(personId),
        summary: dealId
          ? `Loggade samtalet i Pipedrive och skapade affären ${deal!.name}, ${deal!.amount.toLocaleString('sv-SE')} kr.`
          : 'Loggade samtalet på personen i Pipedrive.',
      }
    },

    /** Pipedrive saknar offert-API: raderna läggs som produkter på affären. */
    async createQuote(input: CrmQuoteInput): Promise<CrmQuoteResult> {
      let dealId = Number(refId(input.dealRef, 'deal')) || null
      if (!dealId) {
        const personId =
          Number(refId(input.dealRef, 'person')) ||
          (await findPerson(input.contact)) ||
          (await createPerson(input.contact))
        dealId = await createDeal(input.title, quoteTotal(input.lines), personId)
      }
      for (const line of input.lines) {
        await call(`/deals/${dealId}/products`, {
          method: 'POST',
          body: JSON.stringify({
            product_id: await productId(line.name, line.price),
            item_price: line.price,
            quantity: line.qty,
          }),
        })
      }
      await call('/notes', {
        method: 'POST',
        body: JSON.stringify({
          content: `Offert ”${input.title}” skapad av Callmine, giltig till ${input.validUntil}.`,
          deal_id: dealId,
        }),
      })
      return { id: `deal:${dealId}`, url: dealUrl(dealId), signable: false }
    },
  }
}
