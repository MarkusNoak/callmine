import { NextResponse } from 'next/server'
import { apiScope, unauthorized } from '@/lib/tenant'

/** Markerar ett utkast som godkänt av säljaren. */
export async function PATCH(_request: Request, ctx: RouteContext<'/api/agent-runs/[id]'>) {
  const { id } = await ctx.params
  const scope = await apiScope()
  if (!scope) return unauthorized()
  const { error } = await scope.db
    .from('agent_runs')
    .update({ status: 'done' })
    .eq('org_id', scope.orgId)
    .eq('id', id)
    .eq('status', 'needs_approval')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
