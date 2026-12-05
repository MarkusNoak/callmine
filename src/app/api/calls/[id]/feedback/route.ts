import { NextResponse } from 'next/server'
import { z } from 'zod'
import { isDemo } from '@/lib/data'
import { saveCallFeedback } from '@/lib/learning/feedback'
import { FeedbackInputSchema } from '@/lib/learning/types'
import { getTenantOrNull, unauthorized } from '@/lib/tenant'

/**
 * Säljarens "stämmer det?" på en signal, på värdet, sammanfattningen eller
 * transkriptet. Sparas i call_feedback och används som historik i nästa analys
 * och i exporten för träning.
 */
export async function POST(request: Request, ctx: RouteContext<'/api/calls/[id]/feedback'>) {
  const { id } = await ctx.params
  const parsed = FeedbackInputSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: z.prettifyError(parsed.error) }, { status: 400 })
  }

  // Exempelläget har ingen databas: valet visas men sparas inte.
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })

  const tenant = await getTenantOrNull()
  if (!tenant) return unauthorized()
  const scope = { db: tenant.db, orgId: tenant.org.id }

  const { error } = await saveCallFeedback(scope, tenant.user.id, id, parsed.data)
  if (error) {
    // 23503: samtalet finns inte i organisationen. 22P02: id:t är inget giltigt id.
    if (error.code === '23503' || error.code === '22P02') {
      return NextResponse.json({ error: 'Samtalet hittades inte' }, { status: 404 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
