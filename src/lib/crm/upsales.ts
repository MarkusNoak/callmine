import 'server-only'
import { jsonClient } from './http'
import type { CrmAdapter, CrmCallLog, CrmDeal, CrmResult } from './types'

type Up<T> = { data: T }

/**
 * Upsales REST API v2 (integration.upsales.com/api/v2) via UPSALES_API_TOKEN.
 * BEST-EFFORT: Upsales publika dokumentation är tunn, fältnamnen bygger på
 * deras v2-modell (accounts, contacts, activities, opportunities) och bör
 * verifieras mot kundens konto innan skarp drift. Se docs/crm.md.
 */
export function createUpsalesAdapter(token: string): CrmAdapter {
  const call = jsonClient('Upsales', 'https://integration.upsales.com/api/v2', {})
  const withToken = (path: string) => `${path}${path.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`

  async function userId(): Promise<number> {
    if (process.env.UPSALES_USER_ID) return Number(process.env.UPSALES_USER_ID)
    const self = await call<Up<{ id: number }>>(withToken('/self'))
    return self.data.id
  }

  async function findOrCreateAccount(name: string): Promise<number> {
    const found = await call<Up<{ id: number }[]>>(withToken(`/accounts?name=${encodeURIComponent(name)}&limit=1`))
    if (found.data[0]) return found.data[0].id
    const created = await call<Up<{ id: number }>>(withToken('/accounts'), {
      method: 'POST',
      body: JSON.stringify({ name, users: [{ id: await userId() }] }),
    })
    return created.data.id
  }

  async function findOrCreateContact(log: CrmCallLog, accountId: number): Promise<number> {
    if (log.phone) {
      const found = await call<Up<{ id: number }[]>>(withToken(`/contacts?phone=${encodeURIComponent(log.phone)}&limit=1`))
      if (found.data[0]) return found.data[0].id
    }
    const created = await call<Up<{ id: number }>>(withToken('/contacts'), {
      method: 'POST',
      body: JSON.stringify({
        name: log.customerName ?? 'Okänd kund',
        phone: log.phone,
        client: { id: accountId },
      }),
    })
    return created.data.id
  }

  return {
    id: 'upsales',
    name: 'Upsales',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const user = await userId()
      // Upsales kräver ett företag för varje kontakt.
      const accountId = await findOrCreateAccount(log.company ?? log.customerName ?? 'Okänt företag')
      const contactId = await findOrCreateContact(log, accountId)

      await call(withToken('/activities'), {
        method: 'POST',
        body: JSON.stringify({
          description: 'Samtal (Callmine)',
          notes: log.body,
          date: log.occurredAt,
          closeDate: log.occurredAt,
          client: { id: accountId },
          contacts: [{ id: contactId }],
          users: [{ id: user }],
          ...(process.env.UPSALES_ACTIVITY_TYPE_ID ? { activityType: { id: Number(process.env.UPSALES_ACTIVITY_TYPE_ID) } } : {}),
        }),
      })

      let oppId: number | null = null
      if (deal && deal.amount > 0) {
        const opp = await call<Up<{ id: number }>>(withToken('/opportunities'), {
          method: 'POST',
          body: JSON.stringify({
            description: deal.name,
            notes: deal.basis,
            date: new Date().toISOString().slice(0, 10),
            value: deal.amount,
            currency: 'SEK',
            client: { id: accountId },
            contact: { id: contactId },
            user: { id: user },
            ...(process.env.UPSALES_STAGE_ID ? { stage: { id: Number(process.env.UPSALES_STAGE_ID) } } : {}),
          }),
        })
        oppId = opp.data.id
      }

      return {
        ref: oppId ? `deal:${oppId}` : `contact:${contactId}`,
        url: null,
        summary: oppId
          ? `Loggade samtalet i Upsales och skapade möjligheten ${deal!.name}, ${deal!.amount.toLocaleString('sv-SE')} kr.`
          : 'Loggade samtalet som aktivitet i Upsales.',
      }
    },
  }
}
