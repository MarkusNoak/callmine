import type { Analysis } from '@/lib/analyze'
import { correctedValue, latestFeedback, type CallFeedback } from '@/lib/learning/types'
import type { LeadStatus } from '@/types'

/**
 * Ett träningsexempel per samtal, för att senare finjustera en egen modell:
 * indata är samma text som analysen får, utdata är analysen rättad med
 * säljarnas återkoppling och det faktiska utfallet. Ren funktion; exporten
 * (scripts/export-training.ts) sköter databasen.
 *
 * Rättningarna är medvetet enkla och står i meta, så att den som tränar kan
 * välja bort dem:
 * - signaler som markerats som fel tas bort;
 * - ett rättat värde ersätter AI:ns uppskattning, annars värdet på en vunnen affär;
 * - en rättad sammanfattning ersätter AI:ns;
 * - vunnen affär: is_lead blir sant; avfärdad av säljaren: is_lead falskt och poängen högst 30;
 * - ett transkript som markerats som fel ger inget exempel alls (indata är fel).
 */

export interface TrainingCall {
  id: string
  created_at: string
  analysis: Analysis
  lead_status: LeadStatus
  deal_value: number | null
}

export interface TrainingRecord {
  input: string
  output: Analysis
  meta: {
    call_id: string
    created_at: string
    lead_status: LeadStatus
    /** Sant om samtalet har återkoppling eller ett avgjort utfall. */
    reviewed: boolean
    corrections: string[]
  }
}

const DECIDED: LeadStatus[] = ['won', 'lost', 'dismissed']
const DISMISSED_MAX_SCORE = 30

/** Rättar analysen. Returnerar null när exemplet inte ska användas. */
export function correctAnalysis(
  call: TrainingCall,
  rows: Pick<CallFeedback, 'kind' | 'target' | 'verdict' | 'correction' | 'created_at'>[],
): { output: Analysis; corrections: string[]; reviewed: boolean } | null {
  const feedback = latestFeedback(rows)
  if (feedback.some((f) => f.kind === 'transcript' && f.verdict === 'wrong')) return null

  const corrections: string[] = []
  const a: Analysis = structuredClone(call.analysis)

  const wrong = new Set(
    feedback.filter((f) => f.kind === 'signal' && f.verdict === 'wrong').map((f) => f.target.index),
  )
  if (wrong.size) {
    a.signals = a.signals.filter((_, i) => !wrong.has(i))
    corrections.push(`signals_removed:${[...wrong].sort().join(',')}`)
  }

  const fixed = correctedValue(feedback)
  if (fixed != null) {
    a.estimated_value_sek = fixed
    a.value_basis = a.value_basis ? `${a.value_basis} (värdet rättat av säljaren)` : 'Värdet rättat av säljaren.'
    corrections.push('value_corrected')
  } else if (call.lead_status === 'won' && call.deal_value && call.deal_value !== a.estimated_value_sek) {
    a.estimated_value_sek = call.deal_value
    corrections.push('value_from_won_deal')
  }

  const summary = feedback.find((f) => f.kind === 'summary' && f.verdict === 'wrong')
  if (summary?.correction?.text) {
    a.summary = summary.correction.text
    corrections.push('summary_corrected')
  } else if (summary) {
    corrections.push('summary_flagged')
  }

  if (call.lead_status === 'won' && !a.is_lead) {
    a.is_lead = true
    corrections.push('is_lead_from_won')
  }
  if (call.lead_status === 'dismissed') {
    if (a.is_lead) corrections.push('is_lead_from_dismissed')
    a.is_lead = false
    a.score = Math.min(a.score, DISMISSED_MAX_SCORE)
  }

  return { output: a, corrections, reviewed: feedback.length > 0 || DECIDED.includes(call.lead_status) }
}
