import type { Turn } from '@/types'

/**
 * Skydd mot att historiken läcker in i analysen: en signal eller en hänvisning
 * behålls bara om citatet faktiskt finns i det här samtalet. Små modeller i
 * testet kopierade citat och värden från liknande samtal; det här stoppar det.
 *
 * Jämförelsen tål små avvikelser (versaler, skiljetecken, ett par ord): citatet
 * godkänns om det står ordagrant i transkriptet eller om minst 70 % av dess ord
 * finns i en och samma replik.
 */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const words = (s: string) => norm(s).split(' ').filter((w) => w.length >= 3)

export function quoteInTranscript(quote: string, turns: Turn[]): boolean {
  const q = norm(quote)
  if (!q) return false
  const turnTexts = turns.map((t) => norm(t.text))
  if (turnTexts.join(' ').includes(q)) return true
  const qWords = words(quote)
  if (qWords.length === 0) return false
  return turnTexts.some((t) => {
    const set = new Set(t.split(' '))
    const hits = qWords.filter((w) => set.has(w)).length
    return hits / qWords.length >= 0.7
  })
}

export function groundAnalysis<
  A extends { signals: { quote: string }[]; referrals: { quote: string }[] },
>(analysis: A, turns: Turn[]): A {
  return {
    ...analysis,
    signals: analysis.signals.filter((s) => quoteInTranscript(s.quote, turns)),
    referrals: analysis.referrals.filter((r) => quoteInTranscript(r.quote, turns)),
  }
}
