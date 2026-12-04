import 'server-only'
import { createHubSpotAdapter } from './hubspot'
import type { CrmAdapter } from './types'

/** CRM som appen kan koppla till. Fler läggs till som adaptrar här. */
export const CRM_PROVIDERS = [
  { id: 'hubspot', name: 'HubSpot', available: true },
  { id: 'pipedrive', name: 'Pipedrive', available: false },
  { id: 'salesforce', name: 'Salesforce', available: false },
  { id: 'dynamics', name: 'Microsoft Dynamics', available: false },
  { id: 'lime', name: 'Lime CRM', available: false },
  { id: 'upsales', name: 'Upsales', available: false },
  { id: 'superoffice', name: 'SuperOffice', available: false },
] as const

/** Det CRM som är konfigurerat, eller null om inget är kopplat. */
export function getCrm(): CrmAdapter | null {
  const provider = process.env.CRM_PROVIDER ?? 'hubspot'
  if (provider === 'hubspot' && process.env.HUBSPOT_ACCESS_TOKEN) {
    return createHubSpotAdapter(process.env.HUBSPOT_ACCESS_TOKEN)
  }
  return null
}
