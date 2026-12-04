import 'server-only'
import { DEMO_PROFILE } from './demo'
import { EMPTY_PROFILE, ProfileSchema, type BusinessProfile } from './types'
import { isDemo } from '@/lib/data'
import { createAdminClient, isSupabaseConfigured } from '@/lib/supabase/admin'

/** Läser profilen. Saknas den, eller är den trasig, används en tom profil så att inget stannar. */
export async function getBusinessProfile(): Promise<BusinessProfile> {
  if (isDemo()) return DEMO_PROFILE
  if (!isSupabaseConfigured()) return EMPTY_PROFILE
  const { data } = await createAdminClient().from('business_profile').select('profile').eq('id', 'default').maybeSingle()
  const parsed = ProfileSchema.safeParse(data?.profile)
  return parsed.success ? parsed.data : EMPTY_PROFILE
}

export async function saveBusinessProfile(profile: BusinessProfile) {
  const { error } = await createAdminClient()
    .from('business_profile')
    .upsert({ id: 'default', profile, updated_at: new Date().toISOString() })
  if (error) throw new Error(error.message)
}
