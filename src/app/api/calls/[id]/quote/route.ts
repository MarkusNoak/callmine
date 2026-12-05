import { NextResponse } from 'next/server'
import { getCrm } from '@/lib/crm'
import { getCall, isDemo } from '@/lib/data'
import { apiScope, ownsEnvIntegrations, unauthorized } from '@/lib/tenant'
import { formatMoney } from '@/lib/utils'

type Line = { name: string; qty: number; price: number }

/** Skapar offerten i kundens CRM, med e-signering där CRM:et stöder det. */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const { lines, validUntil } = (await request.json().catch(() => ({}))) as { lines?: Line[]; validUntil?: string }
  const clean = (lines ?? []).filter((l) => l.name?.trim() && l.qty > 0 && l.price >= 0)
  if (!clean.length || !validUntil) return NextResponse.json({ error: 'Offerten saknar rader.' }, { status: 400 })
  const total = clean.reduce((s, l) => s + l.qty * l.price, 0)

  if (isDemo()) {
    return NextResponse.json({ id: 'demo', url: null, signable: true, summary: `Exempelläge: offerten på ${formatMoney(total)} hade skickats för signering.` })
  }

  const scope = await apiScope()
  if (!scope) return unauthorized()
  const call = await getCall(id, scope)
  if (!call?.analysis) return NextResponse.json({ error: 'Samtalet hittades inte.' }, { status: 404 })
  // CRM:et i miljövariablerna tillhör bara PRIMARY_ORG_ID.
  const crm = ownsEnvIntegrations(scope.orgId) ? getCrm() : null
  if (!crm?.createQuote) return NextResponse.json({ error: 'Det kopplade CRM:et kan inte ta emot offerter.' }, { status: 409 })

  try {
    const a = call.analysis
    const quote = await crm.createQuote({
      dealRef: call.crm_ref ?? undefined,
      contact: { name: a.customer_name, company: a.company, phone: call.customer_phone },
      title: `Offert ${a.company ?? a.customer_name ?? ''}`.trim(),
      lines: clean,
      currency: 'SEK',
      validUntil,
      sellerEmail: call.seller_email,
    })
    const summary = `Skapade offerten på ${formatMoney(total)} i ${crm.name}${quote.signable ? ', redo för e-signering' : ''}.`
    await scope.db.from('agent_runs').insert({ org_id: scope.orgId, call_id: id, agent: 'quote', status: 'done', summary, payload: { ...quote, total } })
    await scope.db.from('calls').update({ lead_status: 'contacted', lead_status_changed_at: new Date().toISOString() }).eq('org_id', scope.orgId).eq('id', id).eq('lead_status', 'new')
    return NextResponse.json({ ...quote, summary })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Okänt fel' }, { status: 502 })
  }
}
