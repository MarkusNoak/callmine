import 'server-only'
import { runAutomationsForCall } from '@/lib/automations/engine'
import { runAgentsForCall } from '@/lib/agents/run'
import { analyzeCall } from '@/lib/analyze'
import { createAdminClient, RECORDINGS_BUCKET } from '@/lib/supabase/admin'
import { transcribe } from '@/lib/transcribe'
import { computeVoiceMetrics } from '@/lib/voice-metrics'
import type { Call } from '@/types'
import { getBusinessProfile } from '@/lib/profile/store'

const SIGNED_URL_TTL_SECONDS = 60 * 30

/**
 * Kör hela kedjan för ett samtal: transkribering, samtalsmått, analys och agenter.
 * Status sparas efter varje steg så att gränssnittet kan visa var det står.
 */
export async function processCall(id: string): Promise<void> {
  const supabase = createAdminClient()

  const update = async (fields: Partial<Call>) => {
    const { error } = await supabase.from('calls').update(fields).eq('id', id)
    if (error) throw new Error(`Kunde inte spara samtalet: ${error.message}`)
  }

  const { data: call, error } = await supabase
    .from('calls')
    .select('id, storage_path, status')
    .eq('id', id)
    .single()
  if (error || !call) throw new Error('Samtalet hittades inte')

  try {
    await update({ status: 'transcribing', error: null })

    const { data: signed, error: signError } = await supabase.storage
      .from(RECORDINGS_BUCKET)
      .createSignedUrl(call.storage_path, SIGNED_URL_TTL_SECONDS)
    if (signError || !signed) {
      throw new Error(`Inspelningen hittades inte: ${signError?.message ?? ''}`)
    }

    const transcription = await transcribe(signed.signedUrl)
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

    const analysis = await analyzeCall(transcription.turns, voiceMetrics, await getBusinessProfile())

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
  const { data: done } = await supabase.from('calls').select('*').eq('id', id).single()
  if (done) {
    await runAgentsForCall(done as Call)
    await runAutomationsForCall(done as Call)
  }
}
