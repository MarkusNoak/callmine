import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'

/** Markerar ett utkast som godkänt av säljaren. */
export async function PATCH(_request: Request, ctx: RouteContext<'/api/agent-runs/[id]'>) {
  const { id } = await ctx.params
  const { error } = await createAdminClient()
    .from('agent_runs')
    .update({ status: 'done' })
    .eq('id', id)
    .eq('status', 'needs_approval')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
