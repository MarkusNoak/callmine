import { NextResponse } from 'next/server'
import { fixGap } from '@/lib/automations/engine'
import type { TriggerKind } from '@/lib/automations/types'
import { isDemo } from '@/lib/data'
import { apiScope, unauthorized } from '@/lib/tenant'

/** Täpper till en lucka för hand, med samma åtgärder som automationen hade gjort. */
export async function POST(request: Request) {
  const { kind, callId, title } = (await request.json().catch(() => ({}))) as { kind?: TriggerKind; callId?: string; title?: string }
  if (!kind || !callId) return NextResponse.json({ error: 'Saknar lucka' }, { status: 400 })
  if (isDemo()) return NextResponse.json({ ok: true, summary: 'Exempelläge: luckan hade täppts till.' })
  const scope = await apiScope()
  if (!scope) return unauthorized()
  try {
    return NextResponse.json({ ok: true, summary: await fixGap({ kind, callId, title: title ?? '' }, scope) })
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Okänt fel' }, { status: 500 })
  }
}
