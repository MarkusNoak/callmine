import 'server-only'
import { runAutomationsForCall } from '@/lib/automations/engine'
import { runAgentsForCall } from '@/lib/agents/run'
import { analyzeCall } from '@/lib/analyze'
import { createAdminClient, RECORDINGS_BUCKET } from '@/lib/supabase/admin'
import { hotwordsFromProfile, transcribe } from '@/lib/transcribe'
import { computeVoiceMetrics } from '@/lib/voice-metrics'
import type { Scope } from '@/lib/tenant'
import type { Call } from '@/types'
import { getBusinessProfile } from '@/lib/profile/store'
import { learnedContext } from '@/lib/learning/history'

const SIGNED_URL_TTL_SECONDS = 60 * 30

/**
 * Kör hela kedjan för ett samtal: transkribering, samtalsmått, analys och agenter.
 * Samtalet måste höra till orgId. Status sparas efter varje steg så att gränssnittet kan visa var det står.
 */
export async function processCall(id: string, orgId: string): Promise<void> {
  // Lagringen och agenterna behöver serverklienten, så varje rad filtreras på organisationen.
  const supabase = createAdminClient()
  const admin: Scope = { db: supabase, orgId }

  const update = async (fields: Partial<Call>) => {
    const { error } = await supabase.from('calls').update(fields).eq('org_id', orgId).eq('id', id)
    if (error) throw new Error(`Kunde inte spara samtalet: ${error.message}`)
  }

  const { data: call, error } = await supabase
    .from('calls')
    .select('id, storage_path, status')
    .eq('org_id', orgId)
    .eq('id', id)
    .single()
  if (error || !call) throw new Error('Samtalet hittades inte')
  // Ljudet har gallrats eller raderats: analysen som finns står kvar orörd.
  if (!call.storage_path) throw new Error('Inspelningen finns inte längre (gallrad enligt organisationens inställning).')

  try {
    await update({ status: 'transcribing', error: null })

    const { data: signed, error: signError } = await supabase.storage
      .from(RECORDINGS_BUCKET)
      .createSignedUrl(call.storage_path, SIGNED_URL_TTL_SECONDS)
    if (signError || !signed) {
      throw new Error(`Inspelningen hittades inte: ${signError?.message ?? ''}`)
    }

    // Profilen behövs både för analysen och för att taligenkänningen ska känna igen produktnamnen.
    const profile = await getBusinessProfile(admin)
    const transcription = await transcribe(signed.signedUrl, { hotwords: hotwordsFromProfile(profile) })
    if (transcription.turns.length === 0) {
      throw new Error('Inget tal hittades i inspelningen')
    }
    const voiceMetrics = computeVoiceMetrics(transcription.turns)

    await update({
      status: 'analyzing',
      language: transcription.language,
      duration_seconds: transcription.durationSeconds,
      transcript: transcription.turns,
      voice_metrics: voiceMetrics,
    })

    // Liknande tidigare samtal med känt utfall eller rättelser, som kalibrering. Tomt om inga finns.
    const history = await learnedContext(admin, transcription.turns, profile, id)
    const analysis = await analyzeCall(transcription.turns, voiceMetrics, profile, history)

    await update({
      status: 'done',
      analysis,
      score: analysis.score,
      is_lead: analysis.is_lead,
      deal_value: analysis.estimated_value_sek || null,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Okänt fel'
    await update({ status: 'failed', error: message })
    throw err
  }

  // Agenterna körs efter att analysen är sparad. Deras fel loggas per agent.
  // Samtal i en samtalsrevision är redan gamla inspelningar som ska bli en rapport:
  // de skickar inga pingar, mejl eller CRM-poster.
  const { data: done } = await supabase.from('calls').select('*').eq('org_id', orgId).eq('id', id).single()
  if (done && !(done as { audit_id?: string | null }).audit_id) {
    await runAgentsForCall(done as Call, admin)
    await runAutomationsForCall(done as Call, admin)
  }
}
