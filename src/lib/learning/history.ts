import 'server-only'
import { formatHistory, type PastCall } from '@/lib/learning/context'
import { keyPhrases, searchQuery } from '@/lib/learning/keyphrases'
import { latestFeedback, type CallFeedback } from '@/lib/learning/types'
import type { BusinessProfile } from '@/lib/profile/types'
import type { Scope } from '@/lib/tenant'
import type { Turn } from '@/types'

const MAX_SIMILAR = 3

type SimilarRow = Omit<PastCall, 'feedback'> & { id: string; rank: number }

/**
 * "Lär sig av historiken": de mest lika tidigare samtalen i organisationen som
 * har ett känt utfall eller återkoppling, som text till analysen. Postgres
 * fulltextsökning (se similar_calls i 0009_learning.sql), inga embeddings.
 *
 * Historiken är ett tillägg. Går något fel, till exempel innan migrationen är
 * körd, loggas det och analysen körs utan historik.
 */
export async function learnedContext(
  scope: Scope,
  turns: Turn[],
  profile?: BusinessProfile,
  excludeCallId?: string,
): Promise<string> {
  try {
    const query = searchQuery(keyPhrases(turns, profile))
    if (!query) return ''
    const { db, orgId } = scope
    const { data, error } = await db.rpc('similar_calls', {
      org: orgId,
      search_text: query,
      exclude_call: excludeCallId ?? null,
      max_results: MAX_SIMILAR,
    })
    if (error) throw new Error(error.message)
    const rows = (data ?? []) as SimilarRow[]
    if (!rows.length) return ''

    const { data: fb, error: fbError } = await db
      .from('call_feedback')
      .select('call_id, kind, target, verdict, correction, created_at')
      .eq('org_id', orgId)
      .in(
        'call_id',
        rows.map((r) => r.id),
      )
    if (fbError) throw new Error(fbError.message)
    const feedback = (fb ?? []) as Pick<CallFeedback, 'call_id' | 'kind' | 'target' | 'verdict' | 'correction' | 'created_at'>[]

    return formatHistory(
      rows.map((r) => ({
        created_at: r.created_at,
        file_name: r.file_name,
        analysis: r.analysis,
        lead_status: r.lead_status,
        deal_value: r.deal_value,
        feedback: latestFeedback(feedback.filter((f) => f.call_id === r.id)),
      })),
    )
  } catch (err) {
    console.warn(`Historiken hämtades inte: ${err instanceof Error ? err.message : err}`)
    return ''
  }
}
