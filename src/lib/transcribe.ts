import 'server-only'
import { toTurns, type SttWord } from '@/lib/turns'
import type { Turn } from '@/types'

interface SttResponse {
  language_code: string
  text: string
  words: SttWord[]
  audio_duration_secs?: number
}

export interface Transcription {
  language: string
  durationSeconds: number
  words: SttWord[]
  turns: Turn[]
}

/** Transkriberar en ljudfil via URL med ElevenLabs Scribe, med talaruppdelning. */
export async function transcribe(audioUrl: string): Promise<Transcription> {
  const apiKey = process.env.ELEVENLABS_API_KEY
  if (!apiKey) throw new Error('ELEVENLABS_API_KEY saknas')

  const base = process.env.ELEVENLABS_API_BASE ?? 'https://api.elevenlabs.io'
  const form = new FormData()
  form.set('model_id', 'scribe_v2')
  form.set('source_url', audioUrl)
  form.set('diarize', 'true')
  form.set('num_speakers', '2')
  form.set('timestamps_granularity', 'word')
  form.set('tag_audio_events', 'false')

  const res = await fetch(`${base}/v1/speech-to-text`, {
    method: 'POST',
    headers: { 'xi-api-key': apiKey },
    body: form,
  })
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500)
    throw new Error(`Transkribering misslyckades (${res.status}): ${detail}`)
  }

  const data = (await res.json()) as SttResponse
  const words = data.words ?? []
  const lastEnd = words.findLast((w) => w.end != null)?.end ?? 0

  return {
    language: data.language_code,
    durationSeconds: data.audio_duration_secs ?? lastEnd,
    words,
    turns: toTurns(words),
  }
}
