import { NextResponse } from 'next/server'
import { processCall } from '@/lib/pipeline'
import { apiScope, unauthorized } from '@/lib/tenant'

// Transkribering och analys av ett längre samtal tar några minuter.
export const maxDuration = 300

export async function POST(
  _request: Request,
  ctx: RouteContext<'/api/calls/[id]/process'>,
) {
  const { id } = await ctx.params
  const scope = await apiScope()
  if (!scope) return unauthorized()
  try {
    await processCall(id, scope.orgId)
    return NextResponse.json({ ok: true })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Okänt fel'
    console.error(`Bearbetning av samtal ${id} misslyckades:`, err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
