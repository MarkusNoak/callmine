import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createAdminClient, isSupabaseConfigured } from '@/lib/supabase/admin'

/** Kontrollerar Stripes signatur, så att bara Stripe kan ändra en prenumeration. */
function verify(payload: string, header: string, secret: string) {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]))
  const t = parts.t
  const sig = header
    .split(',')
    .filter((p) => p.startsWith('v1='))
    .map((p) => p.slice(3))
  if (!t || !sig.length) return false
  // Gamla anrop släpps inte igenom, så att ett avlyssnat anrop inte kan spelas upp igen.
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false
  const expected = createHmac('sha256', secret).update(`${t}.${payload}`).digest()
  return sig.some((s) => {
    const given = Buffer.from(s, 'hex')
    return given.length === expected.length && timingSafeEqual(given, expected)
  })
}

type Sub = {
  id: string
  customer: string
  status: string
  current_period_end?: number
  metadata?: { plan?: string }
  items?: { data?: { quantity?: number; current_period_end?: number }[] }
}

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: 'STRIPE_WEBHOOK_SECRET saknas' }, { status: 503 })
  const payload = await request.text()
  if (!verify(payload, request.headers.get('stripe-signature') ?? '', secret)) {
    return NextResponse.json({ error: 'Fel signatur' }, { status: 400 })
  }
  const event = JSON.parse(payload) as { type: string; data: { object: Sub } }
  if (!event.type.startsWith('customer.subscription.')) return NextResponse.json({ ok: true })

  const s = event.data.object
  const end = s.current_period_end ?? s.items?.data?.[0]?.current_period_end
  if (isSupabaseConfigured()) {
    const { error } = await createAdminClient()
      .from('subscriptions')
      .upsert({
        id: s.id,
        customer_id: s.customer,
        status: event.type === 'customer.subscription.deleted' ? 'canceled' : s.status,
        plan: s.metadata?.plan ?? null,
        seats: s.items?.data?.[0]?.quantity ?? 1,
        current_period_end: end ? new Date(end * 1000).toISOString() : null,
        updated_at: new Date().toISOString(),
      })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
