import type { Turn } from '@/types'

export interface SttWord {
  text: string
  type: 'word' | 'spacing' | 'audio_event'
  start: number | null
  end: number | null
  speaker_id: string | null
}

/** Slår ihop ord till talarturer: ny tur när talaren byts. */
export function toTurns(words: SttWord[]): Turn[] {
  const turns: Turn[] = []
  for (const w of words) {
    if (w.type === 'audio_event' || w.start == null || w.end == null) {
      // Mellanslag saknar ibland tidsstämpel; häng på dem på pågående tur.
      if (w.type === 'spacing' && turns.length) turns.at(-1)!.text += w.text
      continue
    }
    const speaker = w.speaker_id ?? 'speaker_0'
    const current = turns.at(-1)
    if (current && current.speaker === speaker) {
      current.text += w.text
      current.end = Math.max(current.end, w.end)
    } else {
      turns.push({ speaker, start: w.start, end: w.end, text: w.text })
    }
  }
  return turns
    .map((t) => ({ ...t, text: t.text.trim() }))
    .filter((t) => t.text.length > 0)
}
