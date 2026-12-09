import { NextResponse } from 'next/server'
import { z } from 'zod'
import { isDemo } from '@/lib/data'
import { deleteCall } from '@/lib/privacy'
import { confirms } from '@/lib/privacy-options'
import { apiScope, getTenantOrNull, unauthorized } from '@/lib/tenant'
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

const DeleteBody = z.object({ confirm: z.string().max(200) })

/**
 * Raderar samtalet på begäran: ljudet, transkriptet, analysen, återkopplingen
 * och agenternas körningar. Bara administratörer. Bekräftas med "RADERA".
 */
export async function DELETE(request: Request, ctx: RouteContext<'/api/calls/[id]'>) {
  const { id } = await ctx.params
  const parsed = DeleteBody.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !confirms(parsed.data.confirm)) {
    return NextResponse.json({ error: 'Skriv RADERA för att bekräfta.' }, { status: 400 })
  }

  // Exempelläget har ingen databas: inget raderas.
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })

  const tenant = await getTenantOrNull()
  if (!tenant) return unauthorized()
  try {
    const result = await deleteCall(tenant, id)
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  } catch (err) {
    console.error(`Radering av samtal ${id} misslyckades:`, err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Okänt fel' }, { status: 500 })
  }
}
