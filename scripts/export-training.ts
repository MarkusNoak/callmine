/**
 * Exporterar träningsdata för en egen modell: en JSONL-fil per organisation
 * med {input, output, meta}. Bara organisationer med orgs.training_consent = true.
 * Se docs/larande.md.
 *
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/export-training.ts [--out ./training-export] [--org <org-id>] [--only-reviewed]
 *
 * Behöver NEXT_PUBLIC_SUPABASE_URL och SUPABASE_SERVICE_ROLE_KEY. Läser bara,
 * skriver inget i databasen. Filerna innehåller kunddata: de ligger i
 * .gitignore och ska hanteras som annan persondata.
 *
 * --conditions=react-server behövs för att analysmodulerna är märkta server-only.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { ANALYSIS_SYSTEM, AnalysisSchema, analysisInput } from '../src/lib/analyze'
import { correctAnalysis, type TrainingRecord } from '../src/lib/learning/training'
import type { CallFeedback } from '../src/lib/learning/types'
import { ProfileSchema, profileContext } from '../src/lib/profile/types'
import { computeVoiceMetrics, type VoiceMetrics } from '../src/lib/voice-metrics'
import type { LeadStatus, Turn } from '../src/types'

const PAGE = 500

function args() {
  const argv = process.argv.slice(2)
  const value = (name: string) => {
    const i = argv.indexOf(name)
    return i >= 0 ? argv[i + 1] : undefined
  }
  return {
    out: resolve(value('--out') ?? 'training-export'),
    org: value('--org'),
    onlyReviewed: argv.includes('--only-reviewed'),
  }
}

type CallRow = {
  id: string
  created_at: string
  transcript: Turn[] | null
  voice_metrics: VoiceMetrics | null
  analysis: unknown
  lead_status: LeadStatus
  deal_value: number | null
}

async function all<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1)
    if (error) throw new Error(error.message)
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE) return rows
  }
}

async function exportOrg(db: SupabaseClient, orgId: string, onlyReviewed: boolean) {
  const { data: p } = await db.from('business_profile').select('profile').eq('org_id', orgId).maybeSingle()
  const profile = ProfileSchema.safeParse(p?.profile)
  const business = profile.success ? profileContext(profile.data) : ''

  const calls = await all<CallRow>((from, to) =>
    db
      .from('calls')
      .select('id, created_at, transcript, voice_metrics, analysis, lead_status, deal_value')
      .eq('org_id', orgId)
      .eq('status', 'done')
      .not('analysis', 'is', null)
      .not('transcript', 'is', null)
      .order('created_at')
      .range(from, to),
  )
  const feedback = await all<Pick<CallFeedback, 'call_id' | 'kind' | 'target' | 'verdict' | 'correction' | 'created_at'>>((from, to) =>
    db
      .from('call_feedback')
      .select('call_id, kind, target, verdict, correction, created_at')
      .eq('org_id', orgId)
      .order('created_at')
      .range(from, to),
  )
  const byCall = Map.groupBy(feedback, (f) => f.call_id)

  const records: TrainingRecord[] = []
  const skipped = { invalid: 0, transcript_wrong: 0, unreviewed: 0 }
  for (const c of calls) {
    const analysis = AnalysisSchema.safeParse(c.analysis)
    if (!analysis.success || !c.transcript?.length) {
      skipped.invalid++
      continue
    }
    const fixed = correctAnalysis({ ...c, analysis: analysis.data }, byCall.get(c.id) ?? [])
    if (!fixed) {
      skipped.transcript_wrong++
      continue
    }
    if (onlyReviewed && !fixed.reviewed) {
      skipped.unreviewed++
      continue
    }
    // Indata utan historik: modellen ska lära sig samtalet, inte organisationens tidigare samtal.
    const metrics = c.voice_metrics ?? computeVoiceMetrics(c.transcript)
    records.push({
      input: analysisInput(business, '', c.transcript, metrics),
      output: fixed.output,
      meta: { call_id: c.id, created_at: c.created_at, lead_status: c.lead_status, reviewed: fixed.reviewed, corrections: fixed.corrections },
    })
  }
  return { records, skipped, calls: calls.length }
}

async function main() {
  const { out, org, onlyReviewed } = args()
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL och SUPABASE_SERVICE_ROLE_KEY behövs (t.ex. --env-file=.env.local).')
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  let query = db.from('orgs').select('id, name').eq('training_consent', true)
  if (org) query = query.eq('id', org)
  const { data: orgs, error } = await query
  if (error) throw new Error(`Kunde inte läsa organisationerna: ${error.message}`)
  if (!orgs?.length) {
    console.log(org ? 'Organisationen finns inte eller har inte samtyckt till träning.' : 'Ingen organisation har samtyckt till träning (orgs.training_consent).')
    return
  }

  mkdirSync(out, { recursive: true })
  // Samma instruktioner som analysen, så att en egen modell tränas och körs med samma systemprompt.
  writeFileSync(join(out, 'system.txt'), ANALYSIS_SYSTEM)
  for (const o of orgs) {
    const { records, skipped, calls } = await exportOrg(db, o.id as string, onlyReviewed)
    const file = join(out, `${o.id}.jsonl`)
    writeFileSync(file, records.map((r) => JSON.stringify(r)).join('\n') + (records.length ? '\n' : ''))
    const reviewed = records.filter((r) => r.meta.reviewed).length
    console.log(
      `${o.name}: ${records.length} exempel av ${calls} samtal (${reviewed} med återkoppling eller utfall). ` +
        `Hoppade över: ${skipped.invalid} ogiltiga, ${skipped.transcript_wrong} med fel transkript, ${skipped.unreviewed} utan återkoppling. ${file}`,
    )
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
