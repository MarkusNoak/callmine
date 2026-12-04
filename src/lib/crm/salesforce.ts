import 'server-only'
import { daysFromNow, jsonClient, quoteTotal, refId, splitName } from './http'
import type { CrmAdapter, CrmCallLog, CrmDeal, CrmQuoteContact, CrmQuoteInput, CrmQuoteResult, CrmResult } from './types'

const VERSION = process.env.SALESFORCE_API_VERSION ?? 'v62.0'

/** Escapar en sträng för SOQL. */
const soql = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")

/**
 * Salesforce REST API via SALESFORCE_INSTANCE_URL och SALESFORCE_ACCESS_TOKEN
 * (OAuth-token från en Connected App / External Client App). Contact, Task,
 * Opportunity samt Quote/QuoteLineItem (eller Opportunity-produkter som reserv).
 */
export function createSalesforceAdapter(instanceUrl: string, token: string): CrmAdapter {
  const base = instanceUrl.replace(/\/$/, '')
  const call = jsonClient('Salesforce', `${base}/services/data/${VERSION}`, { Authorization: `Bearer ${token}` })

  async function query<T>(q: string): Promise<T[]> {
    const res = await call<{ records: T[] }>(`/query?q=${encodeURIComponent(q)}`)
    return res.records
  }

  async function create(sobject: string, fields: Record<string, unknown>): Promise<string> {
    const res = await call<{ id: string }>(`/sobjects/${sobject}`, { method: 'POST', body: JSON.stringify(fields) })
    return res.id
  }

  async function findContact(c: CrmQuoteContact): Promise<string | null> {
    let where: string | null = null
    if (c.email) where = `Email = '${soql(c.email)}'`
    else if (c.phone) where = `Phone = '${soql(c.phone)}' OR MobilePhone = '${soql(c.phone)}'`
    else if (c.name) {
      const { first, last } = splitName(c.name)
      where = last ? `FirstName = '${soql(first)}' AND LastName = '${soql(last)}'` : `LastName = '${soql(first)}'`
    }
    if (!where) return null
    const rows = await query<{ Id: string }>(`SELECT Id FROM Contact WHERE ${where} LIMIT 1`)
    return rows[0]?.Id ?? null
  }

  async function createContact(c: CrmQuoteContact): Promise<string> {
    const { first, last } = splitName(c.name)
    return create('Contact', {
      FirstName: last ? first : null,
      LastName: last || first,
      Phone: c.phone,
      Email: c.email ?? null,
      Description: c.company ? `Företag: ${c.company}` : null,
    })
  }

  async function createOpportunity(name: string, amount: number, description: string, contactId: string) {
    const id = await create('Opportunity', {
      Name: name,
      Amount: amount,
      StageName: process.env.SALESFORCE_OPPORTUNITY_STAGE ?? 'Prospecting',
      CloseDate: daysFromNow(30),
      Description: description,
      LeadSource: 'Callmine',
    })
    await create('OpportunityContactRole', { OpportunityId: id, ContactId: contactId, IsPrimary: true })
    return id
  }

  /** Standardprislistan och en prisposts-id per produktnamn (skapas vid behov). */
  async function standardPricebook(): Promise<string> {
    if (process.env.SALESFORCE_PRICEBOOK_ID) return process.env.SALESFORCE_PRICEBOOK_ID
    const rows = await query<{ Id: string }>('SELECT Id FROM Pricebook2 WHERE IsStandard = true LIMIT 1')
    if (!rows[0]) throw new Error('Salesforce: hittade ingen standardprislista.')
    return rows[0].Id
  }

  async function pricebookEntry(pricebookId: string, name: string, price: number, currency: string) {
    const existing = await query<{ Id: string }>(
      `SELECT Id FROM PricebookEntry WHERE Pricebook2Id = '${soql(pricebookId)}' AND Product2.Name = '${soql(name)}' AND IsActive = true LIMIT 1`,
    )
    if (existing[0]) return existing[0].Id
    const productId = await create('Product2', { Name: name, IsActive: true })
    // CurrencyIsoCode finns bara i organisationer med flera valutor.
    const multi = process.env.SALESFORCE_MULTICURRENCY === 'true' ? { CurrencyIsoCode: currency } : {}
    return create('PricebookEntry', {
      Pricebook2Id: pricebookId,
      Product2Id: productId,
      UnitPrice: price,
      IsActive: true,
      ...multi,
    })
  }

  const recordUrl = (id: string) => `${base}/${id}`

  return {
    id: 'salesforce',
    name: 'Salesforce',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const contact = { name: log.customerName, company: log.company, phone: log.phone }
      const contactId = (await findContact(contact)) ?? (await createContact(contact))
      const oppId = deal && deal.amount > 0 ? await createOpportunity(deal.name, deal.amount, deal.basis, contactId) : null

      await create('Task', {
        Subject: 'Samtal (Callmine)',
        Description: log.body.slice(0, 32000),
        WhoId: contactId,
        ...(oppId ? { WhatId: oppId } : {}),
        Status: 'Completed',
        TaskSubtype: 'Call',
        ActivityDate: log.occurredAt.slice(0, 10),
      })

      return {
        ref: oppId ? `deal:${oppId}` : `contact:${contactId}`,
        url: recordUrl(oppId ?? contactId),
        summary: oppId
          ? `Loggade samtalet i Salesforce och skapade affärsmöjligheten ${deal!.name}, ${deal!.amount.toLocaleString('sv-SE')} kr.`
          : 'Loggade samtalet på kontakten i Salesforce.',
      }
    },

    /**
     * Skapar Quote med QuoteLineItem på affärsmöjligheten. Är Quotes inte
     * aktiverat i organisationen läggs raderna som Opportunity-produkter.
     */
    async createQuote(input: CrmQuoteInput): Promise<CrmQuoteResult> {
      const contactId =
        refId(input.dealRef, 'contact') ?? (await findContact(input.contact)) ?? (await createContact(input.contact))
      const oppId =
        refId(input.dealRef, 'deal') ??
        (await createOpportunity(input.title, quoteTotal(input.lines), 'Skapad av Callmine för offert.', contactId))

      // Affärsmöjligheten måste ha en prislista för att få rader.
      const [opp] = await query<{ Pricebook2Id: string | null }>(
        `SELECT Pricebook2Id FROM Opportunity WHERE Id = '${soql(oppId)}'`,
      )
      const pricebookId = opp?.Pricebook2Id ?? (await standardPricebook())
      if (!opp?.Pricebook2Id) {
        await call(`/sobjects/Opportunity/${oppId}`, { method: 'PATCH', body: JSON.stringify({ Pricebook2Id: pricebookId }) })
      }
      const entries: string[] = []
      for (const line of input.lines) {
        entries.push(await pricebookEntry(pricebookId, line.name, line.price, input.currency))
      }

      try {
        const quoteId = await create('Quote', {
          Name: input.title,
          OpportunityId: oppId,
          Pricebook2Id: pricebookId,
          ContactId: contactId,
          ExpirationDate: input.validUntil,
          Status: 'Draft',
        })
        for (const [i, line] of input.lines.entries()) {
          await create('QuoteLineItem', {
            QuoteId: quoteId,
            PricebookEntryId: entries[i],
            Quantity: line.qty,
            UnitPrice: line.price,
          })
        }
        return { id: `quote:${quoteId}`, url: recordUrl(quoteId), signable: false }
      } catch (err) {
        // Quotes ej aktiverat (INVALID_TYPE / NOT_FOUND): fall tillbaka på produkter.
        if (!/INVALID_TYPE|NOT_FOUND|sObject type 'Quote'/i.test(String(err))) throw err
        for (const [i, line] of input.lines.entries()) {
          await create('OpportunityLineItem', {
            OpportunityId: oppId,
            PricebookEntryId: entries[i],
            Quantity: line.qty,
            UnitPrice: line.price,
          })
        }
        return { id: `deal:${oppId}`, url: recordUrl(oppId), signable: false }
      }
    },
  }
}
