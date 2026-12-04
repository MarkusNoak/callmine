import 'server-only'
import type { CrmAdapter, CrmCallLog, CrmDeal, CrmResult } from './types'

const API = 'https://api.hubapi.com'

// HubSpots fördefinierade kopplingstyper (HUBSPOT_DEFINED).
const NOTE_TO_CONTACT = 202
const DEAL_TO_CONTACT = 3

/**
 * HubSpot via en privat app-token (HUBSPOT_ACCESS_TOKEN). Kräver behörigheterna
 * crm.objects.contacts.read/write och crm.objects.deals.read/write.
 */
export function createHubSpotAdapter(token: string): CrmAdapter {
  async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...init.headers,
      },
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`HubSpot svarade ${res.status}: ${text.slice(0, 300)}`)
    }
    return (await res.json()) as T
  }

  async function findContact(log: CrmCallLog): Promise<string | null> {
    const filters = log.phone
      ? [{ propertyName: 'phone', operator: 'EQ', value: log.phone }]
      : log.customerName
        ? [{ propertyName: 'firstname', operator: 'EQ', value: log.customerName.split(' ')[0] }]
        : null
    if (!filters) return null
    const found = await call<{ results: { id: string; properties: Record<string, string | null> }[] }>(
      '/crm/v3/objects/contacts/search',
      {
        method: 'POST',
        body: JSON.stringify({
          filterGroups: [{ filters }],
          properties: ['firstname', 'lastname', 'company', 'phone'],
          limit: 10,
        }),
      },
    )
    if (log.phone) return found.results[0]?.id ?? null
    // Sökning på förnamn: kräv att efternamnet också stämmer.
    const last = log.customerName?.split(' ').slice(1).join(' ').toLowerCase()
    const match = found.results.find(
      (r) => !last || (r.properties.lastname ?? '').toLowerCase() === last,
    )
    return match?.id ?? null
  }

  async function createContact(log: CrmCallLog): Promise<string> {
    const [firstname, ...rest] = (log.customerName ?? 'Okänd kund').split(' ')
    const created = await call<{ id: string }>('/crm/v3/objects/contacts', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          firstname,
          lastname: rest.join(' '),
          company: log.company ?? '',
          phone: log.phone ?? '',
        },
      }),
    })
    return created.id
  }

  return {
    id: 'hubspot',
    name: 'HubSpot',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const contactId = (await findContact(log)) ?? (await createContact(log))

      await call('/crm/v3/objects/notes', {
        method: 'POST',
        body: JSON.stringify({
          properties: {
            hs_timestamp: log.occurredAt,
            hs_note_body: log.body.replace(/\n/g, '<br>'),
          },
          associations: [
            {
              to: { id: contactId },
              types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: NOTE_TO_CONTACT }],
            },
          ],
        }),
      })

      let dealId: string | null = null
      if (deal && deal.amount > 0) {
        const created = await call<{ id: string }>('/crm/v3/objects/deals', {
          method: 'POST',
          body: JSON.stringify({
            properties: {
              dealname: deal.name,
              amount: String(deal.amount),
              pipeline: process.env.HUBSPOT_PIPELINE ?? 'default',
              dealstage: process.env.HUBSPOT_DEAL_STAGE ?? 'qualifiedtobuy',
              description: deal.basis,
            },
            associations: [
              {
                to: { id: contactId },
                types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: DEAL_TO_CONTACT }],
              },
            ],
          }),
        })
        dealId = created.id
      }

      const portal = process.env.HUBSPOT_PORTAL_ID
      const url = portal
        ? dealId
          ? `https://app.hubspot.com/contacts/${portal}/record/0-3/${dealId}`
          : `https://app.hubspot.com/contacts/${portal}/record/0-1/${contactId}`
        : null

      return {
        ref: dealId ? `deal:${dealId}` : `contact:${contactId}`,
        url,
        summary: dealId
          ? `Loggade samtalet i HubSpot och skapade affären ${deal!.name}, ${deal!.amount.toLocaleString('sv-SE')} kr.`
          : 'Loggade samtalet på kontakten i HubSpot.',
      }
    },
  }
}
