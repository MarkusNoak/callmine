import 'server-only'
import { quoteTotal, refId, splitName } from './http'
import type {
  CrmAdapter,
  CrmCallLog,
  CrmDeal,
  CrmQuoteContact,
  CrmQuoteInput,
  CrmQuoteResult,
  CrmResult,
} from './types'

const API = 'https://api.hubapi.com'

// HubSpots fördefinierade kopplingstyper (HUBSPOT_DEFINED).
const NOTE_TO_CONTACT = 202
const DEAL_TO_CONTACT = 3
const QUOTE_TO_DEAL = 64
const QUOTE_TO_LINE_ITEM = 67
const QUOTE_TO_CONTACT = 69
const QUOTE_TO_TEMPLATE = 286
const QUOTE_TO_SIGNER = 702

type Assoc = { to: { id: string }; types: { associationCategory: 'HUBSPOT_DEFINED'; associationTypeId: number }[] }

function assoc(id: string, typeId: number): Assoc {
  return { to: { id }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: typeId }] }
}

/**
 * HubSpot via en privat app-token (HUBSPOT_ACCESS_TOKEN). Kräver behörigheterna
 * crm.objects.contacts.read/write och crm.objects.deals.read/write, och för
 * offerter även crm.objects.quotes.read/write och crm.objects.line_items.read/write.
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
    if (res.status === 204) return undefined as T
    const text = await res.text()
    return (text ? JSON.parse(text) : undefined) as T
  }

  async function findContact(c: CrmQuoteContact): Promise<string | null> {
    const filters = c.email
      ? [{ propertyName: 'email', operator: 'EQ', value: c.email }]
      : c.phone
        ? [{ propertyName: 'phone', operator: 'EQ', value: c.phone }]
        : c.name
          ? [{ propertyName: 'firstname', operator: 'EQ', value: c.name.split(' ')[0] }]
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
    if (c.email || c.phone) return found.results[0]?.id ?? null
    // Sökning på förnamn: kräv att efternamnet också stämmer.
    const last = c.name?.split(' ').slice(1).join(' ').toLowerCase()
    const match = found.results.find(
      (r) => !last || (r.properties.lastname ?? '').toLowerCase() === last,
    )
    return match?.id ?? null
  }

  async function createContact(c: CrmQuoteContact): Promise<string> {
    const { first, last } = splitName(c.name)
    const created = await call<{ id: string }>('/crm/v3/objects/contacts', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          firstname: first,
          lastname: last,
          company: c.company ?? '',
          phone: c.phone ?? '',
          ...(c.email ? { email: c.email } : {}),
        },
      }),
    })
    return created.id
  }

  async function createDeal(name: string, amount: number, description: string, contactId: string) {
    const created = await call<{ id: string }>('/crm/v3/objects/deals', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          dealname: name,
          amount: String(amount),
          pipeline: process.env.HUBSPOT_PIPELINE ?? 'default',
          dealstage: process.env.HUBSPOT_DEAL_STAGE ?? 'qualifiedtobuy',
          description,
        },
        associations: [assoc(contactId, DEAL_TO_CONTACT)],
      }),
    })
    return created.id
  }

  /** Offertmall: HUBSPOT_QUOTE_TEMPLATE_ID, annars kontots första mall. */
  async function templateId(): Promise<string> {
    if (process.env.HUBSPOT_QUOTE_TEMPLATE_ID) return process.env.HUBSPOT_QUOTE_TEMPLATE_ID
    const res = await call<{ results: { id: string }[] }>(
      '/crm/v3/objects/quote_template?properties=hs_name&limit=1',
    )
    const id = res.results[0]?.id
    if (!id) throw new Error('HubSpot: hittade ingen offertmall. Sätt HUBSPOT_QUOTE_TEMPLATE_ID.')
    return id
  }

  function recordUrl(type: '0-1' | '0-3' | '0-14', id: string): string | null {
    const portal = process.env.HUBSPOT_PORTAL_ID
    return portal ? `https://app.hubspot.com/contacts/${portal}/record/${type}/${id}` : null
  }

  return {
    id: 'hubspot',
    name: 'HubSpot',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const contact = { name: log.customerName, company: log.company, phone: log.phone }
      const contactId = (await findContact(contact)) ?? (await createContact(contact))

      await call('/crm/v3/objects/notes', {
        method: 'POST',
        body: JSON.stringify({
          properties: {
            hs_timestamp: log.occurredAt,
            hs_note_body: log.body.replace(/\n/g, '<br>'),
          },
          associations: [assoc(contactId, NOTE_TO_CONTACT)],
        }),
      })

      const dealId =
        deal && deal.amount > 0 ? await createDeal(deal.name, deal.amount, deal.basis, contactId) : null

      return {
        ref: dealId ? `deal:${dealId}` : `contact:${contactId}`,
        url: dealId ? recordUrl('0-3', dealId) : recordUrl('0-1', contactId),
        summary: dealId
          ? `Loggade samtalet i HubSpot och skapade affären ${deal!.name}, ${deal!.amount.toLocaleString('sv-SE')} kr.`
          : 'Loggade samtalet på kontakten i HubSpot.',
      }
    },

    async createQuote(input: CrmQuoteInput): Promise<CrmQuoteResult> {
      const contactId =
        refId(input.dealRef, 'contact') ??
        (await findContact(input.contact)) ??
        (await createContact(input.contact))
      const dealId =
        refId(input.dealRef, 'deal') ??
        (await createDeal(input.title, quoteTotal(input.lines), 'Skapad av Callmine för offert.', contactId))

      // Offertrader skapas först och kopplas till offerten när den skapas.
      const lineIds: string[] = []
      for (const line of input.lines) {
        const li = await call<{ id: string }>('/crm/v3/objects/line_items', {
          method: 'POST',
          body: JSON.stringify({
            properties: { name: line.name, quantity: String(line.qty), price: String(line.price) },
          }),
        })
        lineIds.push(li.id)
      }

      const quote = await call<{ id: string }>('/crm/v3/objects/quotes', {
        method: 'POST',
        body: JSON.stringify({
          properties: {
            hs_title: input.title,
            hs_expiration_date: input.validUntil,
            hs_currency: input.currency,
            hs_status: 'DRAFT',
            ...(process.env.HUBSPOT_QUOTE_LANGUAGE ? { hs_language: process.env.HUBSPOT_QUOTE_LANGUAGE } : {}),
          },
          associations: [
            assoc(dealId, QUOTE_TO_DEAL),
            assoc(await templateId(), QUOTE_TO_TEMPLATE),
            assoc(contactId, QUOTE_TO_CONTACT),
            ...lineIds.map((id) => assoc(id, QUOTE_TO_LINE_ITEM)),
          ],
        }),
      })

      // E-signatur kräver en signerande kontakt med e-post och rätt HubSpot-licens.
      // Går det inte publiceras offerten utan signering.
      let signable = false
      const wantEsign = process.env.HUBSPOT_QUOTE_ESIGN !== 'false' && !!input.contact.email
      if (wantEsign) {
        try {
          await call(`/crm/v4/objects/quote/${quote.id}/associations/contact/${contactId}`, {
            method: 'PUT',
            body: JSON.stringify([{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: QUOTE_TO_SIGNER }]),
          })
          await call(`/crm/v3/objects/quotes/${quote.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ properties: { hs_esign_enabled: 'true', hs_status: 'APPROVAL_NOT_NEEDED' } }),
          })
          signable = true
        } catch {
          signable = false
        }
      }
      if (!signable) {
        await call(`/crm/v3/objects/quotes/${quote.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ properties: { hs_esign_enabled: 'false', hs_status: 'APPROVAL_NOT_NEEDED' } }),
        })
      }

      const published = await call<{ properties: { hs_quote_link?: string | null } }>(
        `/crm/v3/objects/quotes/${quote.id}?properties=hs_quote_link`,
      )
      return {
        id: `quote:${quote.id}`,
        url: published.properties.hs_quote_link ?? recordUrl('0-14', quote.id),
        signable,
      }
    },
  }
}
