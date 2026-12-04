import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Lösenordsskydd för hela appen (Basic Auth) tills riktig inloggning finns.
 * Appen hanterar samtalsinspelningar och får inte ligga öppen.
 * Utan APP_PASSWORD släpps bara lokal utveckling igenom.
 */
// Den publika sajten: landningssida, priser, demo och anropen de gör.
const PUBLIC = ['/start', '/priser', '/demo', '/api/demo-request', '/api/checkout', '/api/stripe/']

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  if (PUBLIC.some((p) => path === p || path.startsWith(p.endsWith('/') ? p : `${p}/`))) {
    return NextResponse.next()
  }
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
