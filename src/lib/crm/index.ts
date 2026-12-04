import 'server-only'
import { createDynamicsAdapter } from './dynamics'
import { createHubSpotAdapter } from './hubspot'
import { createLimeAdapter } from './lime'
import { createPipedriveAdapter } from './pipedrive'
import { createSalesforceAdapter } from './salesforce'
import { createSuperOfficeAdapter } from './superoffice'
import type { CrmAdapter } from './types'
import { createUpsalesAdapter } from './upsales'
import { createWebhookAdapter } from './webhook'

export type * from './types'

/**
 * CRM som appen kan koppla till. `env` är variablerna som måste vara satta,
 * `beta` betyder att adaptern bygger på tunn leverantörsdokumentation.
 */
export const CRM_PROVIDERS = [
  { id: 'hubspot', name: 'HubSpot', available: true, beta: false, env: ['HUBSPOT_ACCESS_TOKEN'] },
  { id: 'pipedrive', name: 'Pipedrive', available: true, beta: false, env: ['PIPEDRIVE_API_TOKEN'] },
  {
    id: 'salesforce',
    name: 'Salesforce',
    available: true,
    beta: false,
    env: ['SALESFORCE_INSTANCE_URL', 'SALESFORCE_ACCESS_TOKEN'],
  },
  { id: 'dynamics', name: 'Microsoft Dynamics', available: true, beta: false, env: ['DYNAMICS_URL', 'DYNAMICS_ACCESS_TOKEN'] },
  { id: 'lime', name: 'Lime CRM', available: true, beta: true, env: ['LIME_URL', 'LIME_API_KEY'] },
  { id: 'upsales', name: 'Upsales', available: true, beta: true, env: ['UPSALES_API_TOKEN'] },
  {
    id: 'superoffice',
    name: 'SuperOffice',
    available: true,
    beta: true,
    env: ['SUPEROFFICE_URL', 'SUPEROFFICE_ACCESS_TOKEN'],
  },
  { id: 'webhook', name: 'Webhook (Zapier, Make, n8n)', available: true, beta: false, env: ['CRM_WEBHOOK_URL'] },
] as const

export type CrmProviderId = (typeof CRM_PROVIDERS)[number]['id']

/** Valt CRM enligt CRM_PROVIDER (standard: hubspot). */
export function crmProvider(): string {
  return (process.env.CRM_PROVIDER ?? 'hubspot').trim().toLowerCase()
}

/** Det CRM som är konfigurerat, eller null om inget är kopplat. */
export function getCrm(): CrmAdapter | null {
  const e = process.env
  switch (crmProvider()) {
    case 'hubspot':
      return e.HUBSPOT_ACCESS_TOKEN ? createHubSpotAdapter(e.HUBSPOT_ACCESS_TOKEN) : null
    case 'pipedrive':
      return e.PIPEDRIVE_API_TOKEN ? createPipedriveAdapter(e.PIPEDRIVE_API_TOKEN, e.PIPEDRIVE_DOMAIN) : null
    case 'salesforce':
      return e.SALESFORCE_INSTANCE_URL && e.SALESFORCE_ACCESS_TOKEN
        ? createSalesforceAdapter(e.SALESFORCE_INSTANCE_URL, e.SALESFORCE_ACCESS_TOKEN)
        : null
    case 'dynamics':
      return e.DYNAMICS_URL && e.DYNAMICS_ACCESS_TOKEN ? createDynamicsAdapter(e.DYNAMICS_URL, e.DYNAMICS_ACCESS_TOKEN) : null
    case 'lime':
      return e.LIME_URL && e.LIME_API_KEY ? createLimeAdapter(e.LIME_URL, e.LIME_API_KEY) : null
    case 'upsales':
      return e.UPSALES_API_TOKEN ? createUpsalesAdapter(e.UPSALES_API_TOKEN) : null
    case 'superoffice':
      return e.SUPEROFFICE_URL && e.SUPEROFFICE_ACCESS_TOKEN
        ? createSuperOfficeAdapter(e.SUPEROFFICE_URL, e.SUPEROFFICE_ACCESS_TOKEN, e.SUPEROFFICE_APP_TOKEN)
        : null
    case 'webhook':
      return e.CRM_WEBHOOK_URL ? createWebhookAdapter(e.CRM_WEBHOOK_URL, e.CRM_WEBHOOK_SECRET) : null
    default:
      return null
  }
}

export interface CrmStatus {
  /** Värdet i CRM_PROVIDER (eller "hubspot" som standard). */
  provider: string
  /** Visningsnamn, eller providern som den är om den är okänd. */
  name: string
  /** Sant när alla nödvändiga miljövariabler finns. Anropar inte CRM:et. */
  connected: boolean
  /** Om det kopplade CRM:et kan ta emot offerter (createQuote). */
  supportsQuotes: boolean
}

/** Status för UI:t: vilket CRM som är valt, om det är kopplat och kan ta offerter. */
export function crmStatus(): CrmStatus {
  const provider = crmProvider()
  const meta = CRM_PROVIDERS.find((p) => p.id === provider)
  const crm = getCrm()
  return {
    provider,
    name: meta?.name ?? provider,
    connected: crm !== null,
    supportsQuotes: typeof crm?.createQuote === 'function',
  }
}
