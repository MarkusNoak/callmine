import 'server-only'
import { jsonClient, splitName } from './http'
import type { CrmAdapter, CrmCallLog, CrmDeal, CrmResult } from './types'

/** OData-escape av strängar i $filter. */
const odata = (s: string) => s.replace(/'/g, "''")

/**
 * Microsoft Dynamics 365 / Dataverse Web API v9.2 via DYNAMICS_URL (t.ex.
 * https://acme.crm4.dynamics.com) och DYNAMICS_ACCESS_TOKEN (Entra ID-token
 * för en app-användare). Kontakter, telefonsamtal (phonecall) och affärsmöjligheter.
 */
export function createDynamicsAdapter(orgUrl: string, token: string): CrmAdapter {
  const base = orgUrl.replace(/\/$/, '')
  const call = jsonClient('Dynamics', `${base}/api/data/v9.2`, {
    Authorization: `Bearer ${token}`,
    'OData-MaxVersion': '4.0',
    'OData-Version': '4.0',
    Prefer: 'return=representation',
  })

  async function findContact(log: CrmCallLog): Promise<string | null> {
    let filter: string | null = null
    if (log.phone) filter = `telephone1 eq '${odata(log.phone)}' or mobilephone eq '${odata(log.phone)}'`
    else if (log.customerName) {
      const { first, last } = splitName(log.customerName)
      filter = `firstname eq '${odata(first)}'${last ? ` and lastname eq '${odata(last)}'` : ''}`
    }
    if (!filter) return null
    const res = await call<{ value: { contactid: string }[] }>(
      `/contacts?$select=contactid&$top=1&$filter=${encodeURIComponent(filter)}`,
    )
    return res.value[0]?.contactid ?? null
  }

  async function createContact(log: CrmCallLog): Promise<string> {
    const { first, last } = splitName(log.customerName)
    const res = await call<{ contactid: string }>('/contacts?$select=contactid', {
      method: 'POST',
      body: JSON.stringify({
        firstname: last ? first : null,
        lastname: last || first,
        telephone1: log.phone,
        description: log.company ? `Företag: ${log.company}` : null,
      }),
    })
    return res.contactid
  }

  const recordUrl = (entity: string, id: string) =>
    `${base}/main.aspx?pagetype=entityrecord&etn=${entity}&id=${id}`

  return {
    id: 'dynamics',
    name: 'Microsoft Dynamics',
    async logCall(log: CrmCallLog, deal: CrmDeal | null): Promise<CrmResult> {
      const contactId = (await findContact(log)) ?? (await createContact(log))

      let oppId: string | null = null
      if (deal && deal.amount > 0) {
        const opp = await call<{ opportunityid: string }>('/opportunities?$select=opportunityid', {
          method: 'POST',
          body: JSON.stringify({
            name: deal.name,
            estimatedvalue: deal.amount,
            description: deal.basis,
            'parentcontactid@odata.bind': `/contacts(${contactId})`,
          }),
        })
        oppId = opp.opportunityid
      }

      // Telefonsamtal som aktivitet; om det inte går (t.ex. aktiviteten avstängd) blir det en anteckning.
      try {
        await call('/phonecalls?$select=activityid', {
          method: 'POST',
          body: JSON.stringify({
            subject: 'Samtal (Callmine)',
            description: log.body,
            phonenumber: log.phone,
            directioncode: true,
            actualend: log.occurredAt,
            ...(oppId
              ? { 'regardingobjectid_opportunity_phonecall@odata.bind': `/opportunities(${oppId})` }
              : { 'regardingobjectid_contact_phonecall@odata.bind': `/contacts(${contactId})` }),
          }),
        })
      } catch {
        await call('/annotations?$select=annotationid', {
          method: 'POST',
          body: JSON.stringify({
            subject: 'Samtal (Callmine)',
            notetext: log.body,
            'objectid_contact@odata.bind': `/contacts(${contactId})`,
          }),
        })
      }

      return {
        ref: oppId ? `deal:${oppId}` : `contact:${contactId}`,
        url: oppId ? recordUrl('opportunity', oppId) : recordUrl('contact', contactId),
        summary: oppId
          ? `Loggade samtalet i Dynamics och skapade affärsmöjligheten ${deal!.name}, ${deal!.amount.toLocaleString('sv-SE')} kr.`
          : 'Loggade samtalet på kontakten i Dynamics.',
      }
    },
  }
}
