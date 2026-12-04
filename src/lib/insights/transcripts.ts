import 'server-only'
import { isDemo } from '@/lib/data'
import { DEMO_CALLS } from '@/lib/demo'
import type { PatternCall } from '@/lib/insights/patterns'
import { createAdminClient } from '@/lib/supabase/admin'

/** Transkripten behövs bara på coachsidorna, så de läses separat och bara de fält mönstren och radarn använder. */
export async function listPatternCalls(): Promise<PatternCall[]> {
  if (isDemo()) return DEMO_CALLS.filter((c) => c.status === 'done')
  const { data } = await createAdminClient()
    .from('calls')
    .select('id, transcript, analysis, score, lead_status, seller_name')
    .eq('status', 'done')
    .order('created_at', { ascending: false })
    .limit(300)
  return (data ?? []) as PatternCall[]
}
