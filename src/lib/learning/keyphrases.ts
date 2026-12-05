import type { BusinessProfile } from '@/lib/profile/types'
import type { Turn } from '@/types'

/**
 * Nyckelord ur ett nytt samtal, för att hitta liknande samtal med Postgres
 * fulltextsökning. Inga embeddings och inga externa tjänster: vanliga ord tas
 * bort, de ord som återkommer och är längst väger tyngst, och verksamhetens
 * egna signalfraser och produktnamn tas med när de sägs i samtalet.
 */

// Vanliga svenska ord och talspråk som inte säger något om samtalets innehåll.
const STOPWORDS = new Set(
  `och i att det som en på är av för med till den har de inte om ett han hon men var jag vi ni du sig från
  så kan man när år säger hade sin under eller nu också efter bara vid mot där alla mycket sedan mig dig
  oss er dem vara blir blev skulle ska kommer få får fick finns gör göra gjort sätt ju väl nog lite då här
  hur vad vem vilken vilket vilka varför någon något några inget ingen inga denna detta dessa sådan sådant
  mer mest än även bra okej ok ja nej jo hej tack absolut precis just liksom typ alltså faktiskt kanske
  ganska verkligen helt hela heller igen redan fortfarande inom utan över innan mellan genom samma andra annat
  åt upp ut in ner fram bort hit dit tycker tror vet vill måste behöver kunna borde ha haft hade varit
  säga sa sagt kolla se ser tänker tänkte gå går gick ring ringer ringde idag imorgon igår
  min mitt mina din ditt dina vår vårt våra er ert era hans hennes deras dag tid gång`.split(/\s+/),
)

const MAX_TERMS = 14
const MIN_LENGTH = 4

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-zåäöéü0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ''))
    .filter((w) => w.length >= MIN_LENGTH && !STOPWORDS.has(w) && !/^\d+$/.test(w))

/** Profilens fraser och produktnamn som faktiskt sägs i samtalet. */
function profilePhrases(text: string, profile?: BusinessProfile): string[] {
  if (!profile) return []
  const lower = text.toLowerCase()
  const candidates = [...profile.signals.map((s) => s.phrase), ...profile.products.map((p) => p.name)]
  return [...new Set(candidates.map((p) => p.trim().toLowerCase()).filter((p) => p.length >= 3 && lower.includes(p)))]
}

/** De viktigaste orden och fraserna, viktigast först. */
export function keyPhrases(turns: Turn[], profile?: BusinessProfile): string[] {
  const text = turns.map((t) => t.text).join(' ')
  const phrases = profilePhrases(text, profile)
  const counts = new Map<string, number>()
  for (const w of words(text)) counts.set(w, (counts.get(w) ?? 0) + 1)
  const ranked = [...counts.entries()]
    // Ord som återkommer väger mest, längre ord något mer (sammansättningar bär innehåll på svenska).
    .map(([w, n]) => [w, n * (1 + Math.min(w.length, 14) / 10)] as const)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'sv'))
    .map(([w]) => w)
  const inPhrases = new Set(phrases.flatMap((p) => p.split(/\s+/)))
  // Säljarens eget bolagsnamn sägs i nästan varje samtal och skiljer dem inte åt.
  const own = new Set(words(profile?.company ?? ''))
  return [...phrases, ...ranked.filter((w) => !inPhrases.has(w) && !own.has(w))].slice(0, MAX_TERMS)
}

/**
 * Söksträngen till websearch_to_tsquery('swedish', …): fraserna inom citattecken,
 * förenade med "or" så att samtal som delar några av orden räknas, rangordnade
 * efter hur många de delar.
 */
export function searchQuery(phrases: string[]): string {
  return phrases
    .map((p) => p.replace(/["]/g, '').trim())
    .filter(Boolean)
    .map((p) => (p.includes(' ') ? `"${p}"` : p))
    .join(' or ')
}
