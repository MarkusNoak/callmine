import { createClient as createSupabaseClient } from '@supabase/supabase-js'

/** Webbläsarklient. Används bara för uppladdning till signerade URL:er. */
export function createClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )
}
