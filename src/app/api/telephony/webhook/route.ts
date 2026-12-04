import { NextResponse } from 'next/server'
import { defaultProvider, handleWebhook } from '@/lib/telephony'

// Hämtning, transkribering och analys körs efter svaret, inom samma tidsgräns.
export const maxDuration = 300

/**
 * Äldre adress, kvar för befintliga kopplingar. Går till operatören i
 * TELEPHONY_PROVIDER (standard den allmänna webhooken med
 * TELEPHONY_WEBHOOK_SECRET).
 */
export async function POST(request: Request) {
  const { status, body } = await handleWebhook(defaultProvider(), request)
  return NextResponse.json(body, { status })
}
