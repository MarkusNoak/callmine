import { NextResponse } from 'next/server'
import { isDemo } from '@/lib/data'
import { DEMO_PROFILE } from '@/lib/profile/demo'
import { draftProfileFromUrl } from '@/lib/profile/draft'

/** Ett utkast till profilen från bolagets webbplats. Användaren granskar och sparar själv. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { url?: string }
  const raw = String(body.url ?? '').trim()
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`)
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes('.')) throw new Error()
  } catch {
    return NextResponse.json({ error: 'Skriv en webbadress, till exempel dittbolag.se' }, { status: 400 })
  }
  // I exempelläget visas exempelbolaget, så att flödet går att prova.
  if (isDemo()) return NextResponse.json({ profile: { ...DEMO_PROFILE, website: url.hostname }, demo: true })
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'AI-nyckeln saknas, så webbplatsen kan inte läsas. Fyll i profilen för hand så länge.' }, { status: 503 })
  }
  try {
    return NextResponse.json({ profile: await draftProfileFromUrl(url.toString()) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Webbplatsen kunde inte läsas' }, { status: 502 })
  }
}
