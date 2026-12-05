import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { safeEqual } from './util'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type WebhookOrg =
  | { status: 'ok'; orgId: string; viaKey: boolean }
  | { status: 'error'; httpStatus: number; error: string }

/**
 * Vilken organisation ett telefonianrop gäller. Webhooken har ingen inloggad
 * användare, så organisationen måste anges i anropet:
 *
 *   /api/telephony/<operatör>?org=<org_id>&key=<organisationens telefoninyckel>
 *
 * org och key kan också skickas som huvudena X-Callmine-Org och X-Callmine-Key,
 * och nyckeln som "Authorization: Bearer <nyckel>". Nyckeln finns i
 * org_secrets.telephony_key och visas för administratörer på /team.
 *
 * Utan org används PRIMARY_ORG_ID, så att befintliga kopplingar fortsätter att
 * fungera. Då kontrolleras bara operatörens egen hemlighet eller signatur.
 */
export async function resolveWebhookOrg(request: Request): Promise<WebhookOrg> {
  const url = new URL(request.url)
  const orgId = url.searchParams.get('org') ?? request.headers.get('x-callmine-org')
  if (!orgId) {
    const primary = process.env.PRIMARY_ORG_ID?.trim()
    if (primary) return { status: 'ok', orgId: primary, viaKey: false }
    return { status: 'error', httpStatus: 400, error: 'Ange organisationen med ?org= och key=' }
  }
  if (!UUID.test(orgId)) return { status: 'error', httpStatus: 401, error: 'Obehörig' }

  const bearer = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const key = url.searchParams.get('key') ?? request.headers.get('x-callmine-key') ?? bearer
  const { data } = await createAdminClient()
    .from('org_secrets')
    .select('telephony_key')
    .eq('org_id', orgId)
    .maybeSingle()
  if (!data || !safeEqual(key, data.telephony_key as string)) {
    return { status: 'error', httpStatus: 401, error: 'Obehörig' }
  }
  return { status: 'ok', orgId, viaKey: true }
}
