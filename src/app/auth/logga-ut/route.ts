import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { safeNext } from '@/lib/auth'
import { createUserClient, isAuthConfigured } from '@/lib/supabase/server'
import { ORG_COOKIE } from '@/lib/tenant'

/** Loggar ut och går till inloggningen. POST, så att en länk på en annan sajt inte kan logga ut någon. */
export async function POST(request: Request) {
  if (isAuthConfigured()) await (await createUserClient()).auth.signOut()
  ;(await cookies()).delete(ORG_COOKIE)
  // Valfritt: tillbaka hit efter nästa inloggning, t.ex. till en inbjudan.
  const next = safeNext((await request.formData().catch(() => null))?.get('next'), '')
  const login = new URL('/logga-in', request.url)
  if (next) login.searchParams.set('next', next)
  return NextResponse.redirect(login, 303)
}
