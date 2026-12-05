import 'server-only'
import type { BusinessProfile } from '@/lib/profile/types'
import { transcribeWithCallmine } from './callmine'
import { transcribeWithElevenLabs } from './elevenlabs'
import type { TranscribeOptions, Transcription } from './types'

export type { TranscribeOptions, Transcription } from './types'

/**
 * Transkriberar en ljudfil via URL, med ordtider och talaruppdelning.
 * TRANSCRIBE_PROVIDER väljer tjänst: "elevenlabs" (standard) eller "callmine" (egen tjänst på ASR_URL).
 */
export async function transcribe(audioUrl: string, options: TranscribeOptions = {}): Promise<Transcription> {
  const provider = (process.env.TRANSCRIBE_PROVIDER || 'elevenlabs').trim().toLowerCase()
  if (provider === 'callmine') return transcribeWithCallmine(audioUrl, options)
  if (provider === 'elevenlabs') return transcribeWithElevenLabs(audioUrl)
  throw new Error(`Okänd TRANSCRIBE_PROVIDER: ${provider}`)
}

/** Bolagets namn och produktnamnen ur profilen, så att taligenkänningen känner igen dem. */
export function hotwordsFromProfile(profile: BusinessProfile): string[] {
  const terms = [profile.company, ...profile.products.map((p) => p.name)]
  const seen = new Set<string>()
  return terms
    .map((t) => t.trim())
    .filter((t) => {
      const key = t.toLowerCase()
      if (!t || seen.has(key)) return false
      seen.add(key)
      return true
    })
}
