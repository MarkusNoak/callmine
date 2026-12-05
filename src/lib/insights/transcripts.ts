import 'server-only'
import { isDemo } from '@/lib/data'
import { DEMO_CALLS } from '@/lib/demo'
import type { PatternCall } from '@/lib/insights/patterns'
import { userScope, type Scope } from '@/lib/tenant'

/** Transkripten behövs bara på coachsidorna, så de läses separat och bara de fält mönstren och radarn använder. */
export async function listPatternCalls(scope?: Scope): Promise<PatternCall[]> {
  if (isDemo()) return DEMO_CALLS.filter((c) => c.status === 'done')
  const { db, orgId } = scope ?? (await userScope())
  const { data } = await db
    .from('calls')
    .select('id, transcript, analysis, score, lead_status, seller_name')
    .eq('org_id', orgId)
    .eq('status', 'done')
    .order('created_at', { ascending: false })
    .limit(300)
  return (data ?? []) as PatternCall[]
}
