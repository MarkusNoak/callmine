import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Inloggning för hela appen.
 *
 * Med Supabase konfigurerat (och utan exempelläge) gäller Supabase Auth:
 * sessionen förnyas vid varje anrop och den som inte är inloggad skickas till
 * /logga-in (API-anrop får 401).
 *
 * Utan Supabase finns det gamla lösenordsskyddet kvar (Basic Auth med
 * APP_PASSWORD), även i exempelläget. Utan APP_PASSWORD släpps bara lokal
 * utveckling igenom.
 */
// Den publika sajten: landningssida, priser, demo och anropen de gör, plus inloggningen.
// /r/ är delade samtalsrevisioner, som läses med en slumpad token i stället för inloggning.
const PUBLIC = [
  '/start',
  '/priser',
  '/demo',
  '/api/demo-request',
  '/api/checkout',
  '/api/stripe/',
  '/logga-in',
  '/auth/',
  '/inbjudan/',
  '/r/',
]

const isPublic = (path: string) =>
  PUBLIC.some((p) => path === p || path.startsWith(p.endsWith('/') ? p : `${p}/`))

const supabaseAuthEnabled = () =>
  process.env.DEMO_MODE !== '1' &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)

export async function proxy(request: NextRequest) {
  if (supabaseAuthEnabled()) return supabaseGate(request)

  const path = request.nextUrl.pathname
  if (isPublic(path)) return NextResponse.next()
  return basicAuth(request)
}

/** Förnyar Supabase-sessionen och släpper bara igenom inloggade till appen. */
async function supabaseGate(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value } of list) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of list) response.cookies.set(name, value, options)
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value)
      },
    },
  })
  // getUser kontrollerar sessionen mot Supabase och förnyar den vid behov.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  if (user || isPublic(path)) return response

  if (path.startsWith('/api/')) {
    return withCookies(NextResponse.json({ error: 'Logga in först' }, { status: 401 }), response)
  }
  const login = request.nextUrl.clone()
  login.pathname = '/logga-in'
  login.search = ''
  if (path !== '/') login.searchParams.set('next', `${path}${request.nextUrl.search}`)
  return withCookies(NextResponse.redirect(login), response)
}

/** Behåller kakorna som Supabase satte när svaret byts mot ett annat. */
function withCookies(target: NextResponse, source: NextResponse) {
  for (const cookie of source.cookies.getAll()) target.cookies.set(cookie)
  return target
}

/** Det gamla lösenordsskyddet, när Supabase inte är konfigurerat. */
function basicAuth(request: NextRequest) {
  const password = process.env.APP_PASSWORD

  if (!password) {
    if (process.env.NODE_ENV !== 'production') return NextResponse.next()
    return new NextResponse('APP_PASSWORD är inte satt', { status: 503 })
  }

  const header = request.headers.get('authorization') ?? ''
  const [scheme, encoded] = header.split(' ')
  if (scheme === 'Basic' && encoded) {
    const decoded = atob(encoded)
    const given = decoded.slice(decoded.indexOf(':') + 1)
    if (given === password) return NextResponse.next()
  }

  return new NextResponse('Inloggning krävs', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="Callmine"' },
  })
}

export const config = {
  // Telefoniwebhooken och schemaläggaren skyddas med egna hemligheter i stället.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/telephony/|api/cron/).*)'],
}
