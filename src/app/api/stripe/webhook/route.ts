import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createAdminClient, isSupabaseConfigured } from '@/lib/supabase/admin'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
  metadata?: { plan?: string; org_id?: string }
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
    const db = createAdminClient()
    const status = event.type === 'customer.subscription.deleted' ? 'canceled' : s.status
    // Organisationen kommer från checkoutens metadata (subscription_data[metadata][org_id]),
    // annars från en tidigare koppling mellan Stripe-kunden och organisationen.
    let orgId = UUID.test(s.metadata?.org_id ?? '') ? s.metadata!.org_id! : null
    if (orgId) {
      const { data: org } = await db.from('orgs').select('id').eq('id', orgId).maybeSingle()
      if (!org) orgId = null
    }
    if (!orgId) {
      const { data: org } = await db.from('orgs').select('id').eq('stripe_customer_id', s.customer).maybeSingle()
      orgId = (org?.id as string | undefined) ?? null
    }
    const { error } = await db
      .from('subscriptions')
      .upsert({
        id: s.id,
        org_id: orgId,
        customer_id: s.customer,
        status,
        plan: s.metadata?.plan ?? null,
        seats: s.items?.data?.[0]?.quantity ?? 1,
        current_period_end: end ? new Date(end * 1000).toISOString() : null,
        updated_at: new Date().toISOString(),
      })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    if (orgId) {
      const active = status === 'active' || status === 'trialing' || status === 'past_due'
      const { error: orgError } = await db
        .from('orgs')
        .update({ stripe_customer_id: s.customer, plan: active ? (s.metadata?.plan ?? null) : null })
        .eq('id', orgId)
      if (orgError) return NextResponse.json({ error: orgError.message }, { status: 500 })
    }
  }
  return NextResponse.json({ ok: true })
}
