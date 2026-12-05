import { NextResponse } from 'next/server'
import { sweepGaps } from '@/lib/automations/engine'
import { listOrgIds, orgScope } from '@/lib/tenant'

export const maxDuration = 300

/** Letar luckor varje timme, per organisation, och låter automationerna täppa till dem. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Saknar behörighet' }, { status: 401 })
  }
  const results: Record<string, unknown> = {}
  for (const orgId of await listOrgIds()) {
    try {
      results[orgId] = await sweepGaps(orgScope(orgId))
    } catch (err) {
      results[orgId] = { error: err instanceof Error ? err.message : 'Okänt fel' }
    }
  }
  return NextResponse.json(results)
}
