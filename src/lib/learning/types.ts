import { z } from 'zod'

/**
 * Säljarnas återkoppling på en analys: stämmer signalen, värdet, sammanfattningen
 * eller transkriptet? Raderna läggs till i call_feedback och den senaste per mål
 * gäller. Samma schema används av API:t, av hämtningen av historik och av exporten
 * för träning.
 */

export const FEEDBACK_KINDS = ['signal', 'value', 'summary', 'transcript'] as const
export const VERDICTS = ['correct', 'wrong'] as const

export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]
export type Verdict = (typeof VERDICTS)[number]

export const FeedbackTargetSchema = z
  .object({
    index: z.number().int().min(0).max(200).optional(),
    type: z.string().max(40).optional(),
  })
  .strict()

export const FeedbackCorrectionSchema = z
  .object({
    value_sek: z.number().int().min(0).max(1_000_000_000).optional(),
    text: z.string().max(2000).optional(),
  })
  .strict()

export const FeedbackInputSchema = z
  .object({
    kind: z.enum(FEEDBACK_KINDS),
    target: FeedbackTargetSchema.default({}),
    verdict: z.enum(VERDICTS),
    correction: FeedbackCorrectionSchema.nullable().default(null),
  })
  .refine((f) => f.kind !== 'signal' || f.target.index !== undefined, {
    message: 'En signal behöver sitt index',
    path: ['target', 'index'],
  })
  .refine((f) => f.kind !== 'value' || f.verdict === 'correct' || f.correction?.value_sek !== undefined, {
    message: 'Ett rättat värde behöver beloppet',
    path: ['correction', 'value_sek'],
  })

export type FeedbackInput = z.infer<typeof FeedbackInputSchema>

export interface CallFeedback extends FeedbackInput {
  id: string
  call_id: string
  created_by: string | null
  created_at: string
}

/** Nyckeln som avgör vilken återkoppling som ersätter vilken: samma sort och samma mål. */
export const feedbackKey = (f: Pick<FeedbackInput, 'kind' | 'target'>) =>
  f.kind === 'signal' ? `signal:${f.target.index}` : f.kind

/** Den senaste återkopplingen per mål. Raderna kan komma i vilken ordning som helst. */
export function latestFeedback<T extends Pick<CallFeedback, 'kind' | 'target' | 'created_at'>>(rows: T[]): T[] {
  const latest = new Map<string, T>()
  for (const r of rows) {
    const key = feedbackKey(r)
    const seen = latest.get(key)
    if (!seen || r.created_at > seen.created_at) latest.set(key, r)
  }
  return [...latest.values()]
}

/** Det rättade affärsvärdet, om någon har rättat det. */
export function correctedValue(rows: Pick<CallFeedback, 'kind' | 'verdict' | 'correction'>[]): number | null {
  const v = rows.find((r) => r.kind === 'value' && r.verdict === 'wrong')
  return v?.correction?.value_sek ?? null
}
