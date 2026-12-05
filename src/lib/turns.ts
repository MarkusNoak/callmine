import type { Turn } from '@/types'

export interface SttWord {
  text: string
  type: 'word' | 'spacing' | 'audio_event'
  start: number | null
  end: number | null
  speaker_id: string | null
}

/** Mellanslag och tomma tecken. De har ibland tidsstämplar som täcker tystnaden efter ett ord. */
const isSpacing = (w: SttWord) => w.type === 'spacing' || !w.text.trim()

/**
 * Slår ihop ord till talarturer: ny tur när talaren byts.
 *
 * Bara riktiga ord styr turens start, slut och talare. Ett mellanslag kan ha en
 * tidsstämpel som sträcker sig över hela tystnaden som följer, och skulle då
 * blåsa upp taltiden och dölja pauser i samtalsmåtten. Mellanslagens text
 * hängs därför bara på den pågående turen.
 */
export function toTurns(words: SttWord[]): Turn[] {
  const turns: Turn[] = []
  for (const w of words) {
    if (w.type === 'audio_event') continue
    if (isSpacing(w)) {
      if (turns.length) turns.at(-1)!.text += w.text
      continue
    }
    if (w.start == null || w.end == null) continue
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
