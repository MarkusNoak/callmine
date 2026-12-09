import { NextResponse } from 'next/server'
import { isAuditId, newShareToken } from '@/lib/audit/data'
import { DEMO_SHARE_TOKEN } from '@/lib/audit/demo'
import { isDemo } from '@/lib/data'
import { apiScope, unauthorized } from '@/lib/tenant'

/**
 * Delningslänken för en revision: /r/<token> visar rapporten utan inloggning.
 * POST skapar en ny token (en gammal länk slutar då fungera), DELETE tar bort den.
 */
async function setToken(id: string, token: string | null) {
  if (isDemo()) return NextResponse.json({ ok: true, token: token ? DEMO_SHARE_TOKEN : null, demo: true })
  if (!isAuditId(id)) return NextResponse.json({ error: 'Revisionen hittades inte.' }, { status: 404 })
  const scope = await apiScope()
  if (!scope) return unauthorized()
  const { data, error } = await scope.db
    .from('audits')
    .update({ share_token: token })
    .eq('org_id', scope.orgId)
    .eq('id', id)
    .select('id')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Revisionen hittades inte.' }, { status: 404 })
  return NextResponse.json({ ok: true, token })
}

export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  return setToken(id, newShareToken())
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  return setToken(id, null)
}
