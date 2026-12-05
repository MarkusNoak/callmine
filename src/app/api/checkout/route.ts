import { NextResponse } from 'next/server'
import { planById } from '@/lib/billing/plans'
import { isDemo } from '@/lib/data'
import { isAuthConfigured } from '@/lib/supabase/server'
import { getTenantOrNull } from '@/lib/tenant'

/**
 * Startar en betalning i Stripe och skickar kunden dit. Anropar Stripes API
 * direkt, så att appen inte behöver ett paket till. Utan nyckel hänvisas
 * kunden till att boka en demo i stället.
 *
 * Är köparen inloggad följer organisationens id med i metadata, så att
 * Stripe-webhooken kan koppla prenumerationen till rätt organisation.
 * Köp utan inloggning sparas utan organisation och kopplas i efterhand.
 */
export async function POST(request: Request) {
  const form = await request.formData()
  const plan = planById(String(form.get('plan') ?? ''))
  const seats = Math.max(1, Math.min(500, Number(form.get('seats') ?? 1) || 1))
  const origin = process.env.APP_URL || new URL(request.url).origin
  const key = process.env.STRIPE_SECRET_KEY
  const price = plan?.priceEnv ? process.env[plan.priceEnv] : undefined

  if (!plan || !key || !price) return NextResponse.redirect(`${origin}/start#boka`, 303)

  const body = new URLSearchParams({
    mode: 'subscription',
    'line_items[0][price]': price,
    'line_items[0][quantity]': String(seats),
    success_url: `${origin}/priser?klart=1`,
    cancel_url: `${origin}/priser`,
    allow_promotion_codes: 'true',
    billing_address_collection: 'required',
    'tax_id_collection[enabled]': 'true',
    locale: 'sv',
    'metadata[plan]': plan.id,
    'subscription_data[metadata][plan]': plan.id,
  })
  const tenant = !isDemo() && isAuthConfigured() ? await getTenantOrNull() : null
  if (tenant?.org.role === 'admin') {
    body.set('client_reference_id', tenant.org.id)
    body.set('metadata[org_id]', tenant.org.id)
    body.set('subscription_data[metadata][org_id]', tenant.org.id)
    const { data: org } = await tenant.db.from('orgs').select('stripe_customer_id').eq('id', tenant.org.id).maybeSingle()
    if (org?.stripe_customer_id) body.set('customer', org.stripe_customer_id as string)
    else if (tenant.user.email) body.set('customer_email', tenant.user.email)
  }
  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  const session = (await res.json().catch(() => ({}))) as { url?: string; error?: { message?: string } }
  if (!res.ok || !session.url) {
    console.error('Stripe checkout misslyckades', session.error?.message)
    return NextResponse.redirect(`${origin}/priser?fel=1`, 303)
  }
  return NextResponse.redirect(session.url, 303)
}
