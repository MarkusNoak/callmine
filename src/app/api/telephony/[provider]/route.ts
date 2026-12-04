import { NextResponse } from 'next/server'
import { getProvider, handleWebhook } from '@/lib/telephony'

// Hämtning, transkribering och analys körs efter svaret, inom samma tidsgräns.
export const maxDuration = 300

/**
 * Webhook per operatör: /api/telephony/telness, /46elks, /twilio, /generic.
 * Varje operatör kontrollerar sin egen signatur eller hemlighet.
 */
export async function POST(request: Request, { params }: { params: Promise<{ provider: string }> }) {
  const provider = getProvider((await params).provider)
  if (!provider) return NextResponse.json({ error: 'Okänd operatör' }, { status: 404 })
  const { status, body } = await handleWebhook(provider, request)
  return NextResponse.json(body, { status })
}
