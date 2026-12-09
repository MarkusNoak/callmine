import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getAuditProgress, isAuditId } from '@/lib/audit/data'
import { isDemo } from '@/lib/data'
import { apiScope, unauthorized } from '@/lib/tenant'

/** Revisionens läge och samtalens status, som uppladdningen frågar efter medan filerna bearbetas. */
export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  if (isDemo()) return NextResponse.json({ status: 'done', calls: [], demo: true })
  if (!isAuditId(id)) return NextResponse.json({ error: 'Revisionen hittades inte.' }, { status: 404 })
  const scope = await apiScope()
  if (!scope) return unauthorized()
  const progress = await getAuditProgress(id, scope)
  if (!progress) return NextResponse.json({ error: 'Revisionen hittades inte.' }, { status: 404 })
  return NextResponse.json(progress)
}

const Body = z.object({ status: z.enum(['collecting', 'processing', 'done']) })

/** Flyttar revisionen mellan lägena. Klar sätter tiden den blev klar. */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Okänt läge.' }, { status: 400 })
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })
  if (!isAuditId(id)) return NextResponse.json({ error: 'Revisionen hittades inte.' }, { status: 404 })
  const scope = await apiScope()
  if (!scope) return unauthorized()
  const { status } = parsed.data
  const { data, error } = await scope.db
    .from('audits')
    .update({ status, finished_at: status === 'done' ? new Date().toISOString() : null })
    .eq('org_id', scope.orgId)
    .eq('id', id)
    .select('id')
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  if (!data?.length) return NextResponse.json({ error: 'Revisionen hittades inte.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
