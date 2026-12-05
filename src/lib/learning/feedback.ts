import 'server-only'
import { isDemo } from '@/lib/data'
import { latestFeedback, type CallFeedback, type FeedbackInput } from '@/lib/learning/types'
import { userScope, type Scope } from '@/lib/tenant'

/**
 * Återkopplingen på ett samtal, den senaste per mål. Saknas tabellen (innan
 * 0009_learning.sql är körd) visas sidan utan tidigare val.
 */
export async function listCallFeedback(callId: string, scope?: Scope): Promise<CallFeedback[]> {
  if (isDemo()) return []
  const { db, orgId } = scope ?? (await userScope())
  const { data, error } = await db
    .from('call_feedback')
    .select('id, call_id, created_by, created_at, kind, target, verdict, correction')
    .eq('org_id', orgId)
    .eq('call_id', callId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) {
    console.warn(`Kunde inte läsa återkopplingen: ${error.message}`)
    return []
  }
  return latestFeedback((data ?? []) as CallFeedback[])
}

/** Sparar en återkoppling. Samtalet måste höra till organisationen, vilket databasen också kontrollerar. */
export async function saveCallFeedback(scope: Scope, userId: string | null, callId: string, input: FeedbackInput) {
  const { db, orgId } = scope
  return db.from('call_feedback').insert({
    org_id: orgId,
    call_id: callId,
    created_by: userId,
    kind: input.kind,
    target: input.target,
    verdict: input.verdict,
    correction: input.correction,
  })
}
