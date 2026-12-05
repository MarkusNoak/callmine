import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { safeNext } from '@/lib/auth'
import { createUserClient, isAuthConfigured } from '@/lib/supabase/server'

/**
 * Inloggningslänken från mejlet landar här. Koden byts mot en session som
 * sparas i kakor, och användaren skickas vidare. Den som inte är med i någon
 * organisation får skapa en, utom på väg till en inbjudan.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const fail = NextResponse.redirect(new URL('/logga-in?fel=lank', url.origin))
  if (!isAuthConfigured()) return fail

  const next = safeNext(url.searchParams.get('next'))
  const code = url.searchParams.get('code')
  const tokenHash = url.searchParams.get('token_hash')
  const type = url.searchParams.get('type') as EmailOtpType | null

  const supabase = await createUserClient()
  const { data, error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
      : { data: { user: null }, error: new Error('Länken saknar kod') }
  if (error || !data.user) return fail

  if (!next.startsWith('/inbjudan/')) {
    const { count } = await supabase
      .from('memberships')
      .select('org_id', { count: 'exact', head: true })
      .eq('user_id', data.user.id)
    if (!count) return NextResponse.redirect(new URL('/skapa-konto', url.origin))
  }
  return NextResponse.redirect(new URL(next, url.origin))
}
