import 'server-only'
import { daysFromNow, jsonClient, splitName } from './http'
import type { CrmAdapter, CrmCallLog, CrmDeal, CrmResult } from './types'

type Entity = Record<string, unknown>

/**
 * SuperOffice REST Web API (/api/v1) via SUPEROFFICE_URL (t.ex.
 * https://online2.superoffice.com/Cust12345), SUPEROFFICE_ACCESS_TOKEN och
 * SUPEROFFICE_APP_TOKEN (klienthemlighet, skickas som SO-AppToken).
 * BEST-EFFORT: vi utgår från /default-entiteter (Person, Appointment, Sale)
 * och fyller i fälten, vilket är SuperOffices rekommenderade mönster. Sökningen
 * på telefon/namn och fältnamnen bör verifieras mot kundens installation.
 */
export function createSuperOfficeAdapter(tenantUrl: string, token: string, appToken?: string): CrmAdapter {
  const base = tenantUrl.replace(/\/$/, '').replace(/\/api\/v1$/, '')
  const call = jsonClient('SuperOffice', `${base}/api/v1`, {
    Authorization: `Bearer ${token}`,
    ...(appToken ? { 'SO-AppToken': appToken } : {}),
  })

  async function findPerson(log: CrmCallLog): Promise<number | null> {
    if (!log.customerName) return null
    try {
      const filter = `fullName eq '${log.customerName.replace(/'/g, "''")}'`
      const res = await call<{ value: { PrimaryKey?: number; personId?: number }[] }>(
        `/Person?$select=personId&$top=1&$filter=${encodeURIComponent(filter)}`,
      )
      const row = res.value[0]
      return row ? (row.personId ?? row.PrimaryKey ?? null) : null
    } catch {
      return null
    }
  }

  async function createPerson(log: CrmCallLog): Promise<number> {
    const person = await call<Entity>('/Person/default')
    const { first, last } = splitName(log.customerName)
    const saved = await call<{ PersonId: number }>('/Person', {
      method: 'POST',
      body: JSON.stringify({
        ...person,
        Firstname: last ? first : '',
        Lastname: last || first,
        ...(log.phone ? { MobilePhones: [{ Value: log.phone, Description: 'Callmine' }] } : {}),
      }),
    })
    return saved.PersonId
  }

  return {
    id: 'superoffice',
    name: 'SuperOffice',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const personId = (await findPerson(log)) ?? (await createPerson(log))

      const appt = await call<Entity>('/Appointment/default')
      await call('/Appointment', {
        method: 'POST',
        body: JSON.stringify({
          ...appt,
          Description: log.body,
          StartDate: log.occurredAt,
          EndDate: log.occurredAt,
          Completed: 'Completed',
          Person: { PersonId: personId },
        }),
      })

      let saleId: number | null = null
      if (deal && deal.amount > 0) {
        const sale = await call<Entity>('/Sale/default')
        const saved = await call<{ SaleId: number }>('/Sale', {
          method: 'POST',
          body: JSON.stringify({
            ...sale,
            Heading: deal.name,
            Amount: deal.amount,
            SaleText: deal.basis,
            Saledate: daysFromNow(30),
            Person: { PersonId: personId },
          }),
        })
        saleId = saved.SaleId
      }

      return {
        ref: saleId ? `deal:${saleId}` : `person:${personId}`,
        url: null,
        summary: saleId
          ? `Loggade samtalet i SuperOffice och skapade försäljningen ${deal!.name}, ${deal!.amount.toLocaleString('sv-SE')} kr.`
          : 'Loggade samtalet som aktivitet i SuperOffice.',
      }
    },
  }
}
