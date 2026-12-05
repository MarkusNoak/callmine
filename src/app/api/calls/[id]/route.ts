import { NextResponse } from 'next/server'
import { isDemo } from '@/lib/data'
import { apiScope, unauthorized } from '@/lib/tenant'
import { LEAD_STATUSES, type LeadStatus } from '@/types'

/** Uppdaterar leadets status: återkopplingen som visar om listan gav affär. */
export async function PATCH(
  request: Request,
  ctx: RouteContext<'/api/calls/[id]'>,
) {
  const { id } = await ctx.params
  const body = (await request.json().catch(() => null)) as {
    leadStatus?: unknown
  } | null
  const leadStatus = body?.leadStatus as LeadStatus

  if (!LEAD_STATUSES.includes(leadStatus)) {
    return NextResponse.json({ error: 'Ogiltig status' }, { status: 400 })
  }

  // Exempelläget har ingen databas: statusen gäller tills sidan laddas om.
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })

  const scope = await apiScope()
  if (!scope) return unauthorized()
  const { error } = await scope.db
    .from('calls')
    .update({ lead_status: leadStatus, lead_status_changed_at: new Date().toISOString() })
    .eq('org_id', scope.orgId)
    .eq('id', id)
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
