import { NextResponse } from 'next/server'
import { defaultProvider, getProvider, pollRecent } from '@/lib/telephony'
import { safeEqual } from '@/lib/telephony/util'

// Varje nytt samtal hämtas, transkriberas och analyseras inom samma tidsgräns.
export const maxDuration = 300

/**
 * Schemalagd hämtning (t.ex. Vercel Cron) för operatörer som kan lista
 * inspelningar. Skyddas med "Authorization: Bearer <CRON_SECRET>".
 * Valfritt ?provider=46elks, annars TELEPHONY_PROVIDER.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!secret || !safeEqual(given, secret)) {
    return NextResponse.json({ error: 'Obehörig' }, { status: 401 })
  }

  const id = new URL(request.url).searchParams.get('provider')
  const provider = id ? getProvider(id) : defaultProvider()
  if (!provider) return NextResponse.json({ error: 'Okänd operatör' }, { status: 404 })

  const result = await pollRecent(provider)
  if (!result.supported) {
    return NextResponse.json(
      { ...result, error: `${provider.name} stöder inte hämtning, använd webhooken` },
      { status: 400 },
    )
  }
  return NextResponse.json(result, { status: result.errors.length && !result.created.length ? 502 : 200 })
}
