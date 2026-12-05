import 'server-only'
import { DEMO_PROFILE } from './demo'
import { EMPTY_PROFILE, ProfileSchema, type BusinessProfile } from './types'
import { isDemo } from '@/lib/data'
import { isSupabaseConfigured } from '@/lib/supabase/admin'
import { userScope, type Scope } from '@/lib/tenant'

/**
 * Läser organisationens profil. Saknas den, eller är den trasig, används en tom
 * profil så att inget stannar. Utan scope gäller det den inloggade användarens organisation.
 */
export async function getBusinessProfile(scope?: Scope): Promise<BusinessProfile> {
  if (isDemo()) return DEMO_PROFILE
  if (!isSupabaseConfigured()) return EMPTY_PROFILE
  const { db, orgId } = scope ?? (await userScope())
  const { data } = await db.from('business_profile').select('profile').eq('org_id', orgId).maybeSingle()
  const parsed = ProfileSchema.safeParse(data?.profile)
  return parsed.success ? parsed.data : EMPTY_PROFILE
}

export async function saveBusinessProfile(profile: BusinessProfile, scope?: Scope) {
  const { db, orgId } = scope ?? (await userScope())
  const { error } = await db
    .from('business_profile')
    .upsert({ org_id: orgId, profile, updated_at: new Date().toISOString() }, { onConflict: 'org_id' })
  if (error) throw new Error(error.message)
}
