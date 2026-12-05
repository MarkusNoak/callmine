import { NextResponse } from 'next/server'
import { runDaily } from '@/lib/agents/scheduled'
import { listOrgIds, orgScope } from '@/lib/tenant'

export const maxDuration = 300

/** Schemalagda agenter, en organisation i taget. Anropas av Vercel Cron med CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Saknar behörighet' }, { status: 401 })
  }
  const results: Record<string, unknown> = {}
  for (const orgId of await listOrgIds()) {
    try {
      results[orgId] = await runDaily(orgScope(orgId))
    } catch (err) {
      results[orgId] = { error: err instanceof Error ? err.message : 'Okänt fel' }
    }
  }
  return NextResponse.json(results)
}
