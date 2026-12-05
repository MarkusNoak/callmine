import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

/** Om inloggningen kan användas: adressen och den publika nyckeln finns. */
export function isAuthConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
}

/**
 * Serverklient för den inloggade användaren. Går genom RLS, så användaren ser
 * bara sina organisationers rader. Sessionen läses ur och skrivs till kakorna.
 */
export async function createUserClient() {
  const store = await cookies()
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options)
        } catch {
          // Serverkomponenter får inte sätta kakor. Proxyn förnyar sessionen i stället.
        }
      },
    },
  })
}
