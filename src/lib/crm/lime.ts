import 'server-only'
import { jsonClient, splitName } from './http'
import type { CrmAdapter, CrmCallLog, CrmDeal, CrmResult } from './types'

type LimeObject = { _id: number }

/**
 * Lime CRM Limeobject-API via LIME_URL (applikationens adress, t.ex.
 * https://acme.lime-crm.com/acme) och LIME_API_KEY (x-api-key).
 * BEST-EFFORT: Limes datamodell skiljer sig mellan installationer. Vi utgår
 * från standardtyperna person, history och deal och fälten i grundmodellen;
 * typ- och fältnamn kan ändras med LIME_*-variablerna. Se docs/crm.md.
 */
export function createLimeAdapter(appUrl: string, apiKey: string): CrmAdapter {
  const base = appUrl.replace(/\/$/, '').replace(/\/api\/v1$/, '')
  const call = jsonClient('Lime CRM', `${base}/api/v1`, { 'x-api-key': apiKey })
  const T = {
    person: process.env.LIME_PERSON_TYPE ?? 'person',
    history: process.env.LIME_HISTORY_TYPE ?? 'history',
    deal: process.env.LIME_DEAL_TYPE ?? 'deal',
    historyType: process.env.LIME_HISTORY_KIND ?? 'talkedto',
  }

  async function findPerson(log: CrmCallLog): Promise<number | null> {
    if (!log.phone) return null
    try {
      const res = await call<{ _embedded?: { limeobjects?: LimeObject[] } }>(
        `/limeobject/${T.person}/?mobilephone=${encodeURIComponent(log.phone)}&_limit=1`,
      )
      return res._embedded?.limeobjects?.[0]?._id ?? null
    } catch {
      return null
    }
  }

  async function createPerson(log: CrmCallLog): Promise<number> {
    const { first, last } = splitName(log.customerName)
    const res = await call<LimeObject>(`/limeobject/${T.person}/`, {
      method: 'POST',
      body: JSON.stringify({ firstname: first, lastname: last, mobilephone: log.phone ?? '' }),
    })
    return res._id
  }

  return {
    id: 'lime',
    name: 'Lime CRM',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const personId = (await findPerson(log)) ?? (await createPerson(log))

      let dealId: number | null = null
      if (deal && deal.amount > 0) {
        const created = await call<LimeObject>(`/limeobject/${T.deal}/`, {
          method: 'POST',
          body: JSON.stringify({ name: deal.name, value: deal.amount, description: deal.basis, person: personId }),
        })
        dealId = created._id
      }

      await call(`/limeobject/${T.history}/`, {
        method: 'POST',
        body: JSON.stringify({
          note: log.body,
          type: T.historyType,
          date: log.occurredAt,
          person: personId,
          ...(dealId ? { deal: dealId } : {}),
        }),
      })

      return {
        ref: dealId ? `deal:${dealId}` : `person:${personId}`,
        url: null,
        summary: dealId
          ? `Loggade samtalet i Lime CRM och skapade affären ${deal!.name}, ${deal!.amount.toLocaleString('sv-SE')} kr.`
          : 'Loggade samtalet som historik i Lime CRM.',
      }
    },
  }
}
