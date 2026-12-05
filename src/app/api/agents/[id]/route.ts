import { NextResponse } from 'next/server'
import { agentById } from '@/lib/agents/registry'
import { apiScope, unauthorized } from '@/lib/tenant'

/** Slår på eller av en agent. */
export async function PATCH(request: Request, ctx: RouteContext<'/api/agents/[id]'>) {
  const { id } = await ctx.params
  const agent = agentById(id)
  if (!agent || !agent.ready) {
    return NextResponse.json({ error: 'Agenten finns inte' }, { status: 404 })
  }
  const body = (await request.json().catch(() => null)) as { enabled?: unknown } | null
  if (typeof body?.enabled !== 'boolean') {
    return NextResponse.json({ error: 'enabled måste vara sant eller falskt' }, { status: 400 })
  }

  const scope = await apiScope()
  if (!scope) return unauthorized()
  const { error } = await scope.db
    .from('agent_settings')
    .upsert(
      { org_id: scope.orgId, agent: id, enabled: body.enabled, updated_at: new Date().toISOString() },
      { onConflict: 'org_id,agent' },
    )
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
