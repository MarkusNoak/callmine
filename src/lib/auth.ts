import 'server-only'
import { headers } from 'next/headers'

/** Bara relativa adresser i appen, så att inloggningen inte kan skicka vidare till en annan sajt. */
export function safeNext(next: unknown, fallback = '/') {
  const s = typeof next === 'string' ? next : ''
  return s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\') ? s : fallback
}

/** Appens adress för länkar i mejl: APP_URL, annars adressen anropet kom till. */
export async function appOrigin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '')
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}
