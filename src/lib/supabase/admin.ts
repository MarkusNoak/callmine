import 'server-only'
import { createClient } from '@supabase/supabase-js'

export const RECORDINGS_BUCKET = 'recordings'

export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  )
}

/**
 * Serverklient med secret key. Går förbi RLS, så den får aldrig
 * importeras i klientkomponenter.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
}
