import 'server-only'
import { toTurns, type SttWord } from '@/lib/turns'
import type { TranscribeOptions, Transcription } from './types'

/** Svaret från Callmines ASR-tjänst (asr/ i repot). Samma form som Scribe, plus några fält. */
export interface CallmineAsrResponse {
  language_code: string
  language_probability?: number
  text: string
  words: (SttWord & { probability?: number })[]
  audio_duration_secs?: number
  diarization: 'pyannote' | 'stereo' | 'none'
  diarization_note?: string | null
  speakers?: string[]
}

const DEFAULT_TIMEOUT_MS = 15 * 60 * 1000
const MAX_HOTWORDS = 100

/** Översätter tjänstens svar till appens transkript. Orden är redan i appens SttWord-form. */
export function fromCallmineResponse(data: CallmineAsrResponse): Transcription {
  const words: SttWord[] = (data.words ?? []).map((w) => ({
    text: w.text,
    type: w.type,
    start: w.start,
    end: w.end,
    speaker_id: w.speaker_id,
  }))
  const lastEnd = words.findLast((w) => w.end != null)?.end ?? 0
  return {
    language: data.language_code,
    durationSeconds: data.audio_duration_secs ?? lastEnd,
    words,
    turns: toTurns(words),
    diarization: data.diarization,
  }
}

/** Transkriberar via Callmines egen tjänst (KB-Whisper och pyannote), med talaruppdelning. */
export async function transcribeWithCallmine(
  audioUrl: string,
  options: TranscribeOptions = {},
): Promise<Transcription> {
  const base = process.env.ASR_URL
  const token = process.env.ASR_TOKEN
  if (!base) throw new Error('ASR_URL saknas')
  if (!token) throw new Error('ASR_TOKEN saknas')

  const form = new FormData()
  form.set('audio_url', audioUrl)
  form.set('language', 'sv')
  form.set('num_speakers', '2')
  for (const term of (options.hotwords ?? []).slice(0, MAX_HOTWORDS)) form.append('hotwords', term)

  const timeoutMs = Number(process.env.ASR_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS
  const res = await fetch(`${base.replace(/\/+$/, '')}/transcribe`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 500)
    throw new Error(`Transkribering misslyckades (${res.status}): ${detail}`)
  }

  const data = (await res.json()) as CallmineAsrResponse
  if (data.diarization !== 'pyannote') {
    console.warn(`ASR utan pyannote (${data.diarization}): ${data.diarization_note ?? ''}`)
  }
  return fromCallmineResponse(data)
}
