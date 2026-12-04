import { formatTime } from '@/lib/utils'
import type { Call } from '@/types'

export type PatternCall = Pick<Call, 'id' | 'transcript' | 'analysis' | 'score' | 'lead_status' | 'seller_name'>

export interface Example {
  callId: string
  quote: string
  at: string
}

export interface Pattern {
  key: string
  label: string
  kind: 'phrase' | 'behaviour'
  /** Samtal där frasen eller beteendet finns. */
  present: number
  absent: number
  /** Andel bra samtal med respektive utan, 0–1. */
  ratePresent: number
  rateAbsent: number
  /** Skillnad i procentenheter, -1 till 1. */
  lift: number
  example: Example | null
}

export interface Tally {
  label: string
  calls: number
  won: number
  /** Andel av samtalen som ändå blev affär. */
  wonRate: number
}

export interface PatternReport {
  total: number
  good: number
  helps: Pattern[]
  hurts: Pattern[]
  behaviours: Pattern[]
  objections: Tally[]
  competitors: Tally[]
}

/** Samma gräns som coachsidan: affär eller minst 75 i poäng räknas som bra. */
export const isGood = (c: Pick<Call, 'lead_status' | 'score'>) => c.lead_status === 'won' || (c.score ?? 0) >= 75

/** Minsta underlag. Färre samtal än så säger ingenting. */
export const MIN_CALLS = 2

// Vanliga svenska småord. En fras får inte börja eller sluta på ett sådant, annars blir det brus som "det är".
const STOP = new Set(
  (
    'och i att det som en på är av för med till den har de inte om ett han var jag sig från vi så kan man när år säger hon nu ' +
    'ska eller också efter du mig ni dig er oss vad hur kommer blir bara mycket alla här där då ju väl nog nej ja okej mm ' +
    'eh öh lite få får fick hade varit vara sitt sin sina deras vår våra min mitt mina din ditt dina ert era hans hennes ' +
    'detta denna dessa vilket vilken vilka man också än men utan under över mot hos åt genom sedan innan bra just liksom typ '
  )
    .trim()
    .split(/\s+/),
)

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)

const sellerTurns = (c: PatternCall) => (c.transcript ?? []).filter((t) => t.speaker === c.analysis?.seller_speaker)

/** Kända beteenden som går att känna igen i säljarens repliker. */
const BEHAVIOURS: { key: string; label: string; test: (text: string, c: PatternCall) => boolean }[] = [
  {
    key: 'next-step',
    label: 'Ber om nästa steg',
    test: (t) =>
      /ska vi (boka|säga|ses|ta)|boka (in )?(en|ett|tid|möte)|nästa steg|vilken dag passar|passar det (på|med|i)/i.test(t),
  },
  { key: 'price', label: 'Nämner pris', test: (t) => /\d[\d\s]*\s?(kr|kronor)\b|\bpris(et)?\b|\bkostar\b/i.test(t) },
  {
    key: 'open-question',
    label: 'Ställer öppen fråga',
    test: (t) => /\bberätta\b/i.test(t) || /(^|[.!?]\s*)(hur|vad|vilka|varför|på vilket sätt)\b[^?]*\?/i.test(t),
  },
  {
    key: 'summary',
    label: 'Sammanfattar kunden',
    test: (t) => /om jag förstår (dig|er)?\s*rätt|så om jag förstår|så det du säger|om jag sammanfattar/i.test(t),
  },
  {
    key: 'name',
    label: 'Använder kundens namn',
    test: (t, c) => {
      const first = c.analysis?.customer_name?.split(/\s+/)[0]
      const name = first?.replace(/[^\p{L}]/gu, '')
      // Lookaround i stället för \b, som inte känner igen å, ä och ö som bokstäver.
      return !!name && name.length > 1 && new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, 'iu').test(t)
    },
  },
  {
    key: 'postpone',
    label: 'Skjuter upp med "jag återkommer"',
    test: (t) => /\b(jag|och) (återkommer|får räkna|hör av mig)/i.test(t),
  },
]

function measure(key: string, label: string, kind: Pattern['kind'], hits: Map<string, Example>, calls: PatternCall[]): Pattern {
  const withIt = calls.filter((c) => hits.has(c.id))
  const without = calls.filter((c) => !hits.has(c.id))
  const rate = (xs: PatternCall[]) => (xs.length ? xs.filter(isGood).length / xs.length : 0)
  const ratePresent = rate(withIt)
  const rateAbsent = rate(without)
  const lift = ratePresent - rateAbsent
  // Exemplet tas från ett samtal som pekar åt samma håll som skillnaden, så att citatet visar mönstret.
  const pick = withIt.find((c) => isGood(c) === lift >= 0) ?? withIt[0]
  return {
    key,
    label,
    kind,
    present: withIt.length,
    absent: without.length,
    ratePresent,
    rateAbsent,
    lift,
    example: pick ? (hits.get(pick.id) ?? null) : null,
  }
}

/** Säljarfraser på två till fyra ord, med första citatet per samtal. */
function phrases(calls: PatternCall[]) {
  // Namn säger vem som ringde, inte vad som fungerar, så fraser med säljarens eller kundens namn räknas inte.
  const names = new Set(calls.flatMap((c) => words(`${c.seller_name ?? ''} ${c.analysis?.customer_name ?? ''}`)))
  const found = new Map<string, Map<string, Example>>()
  for (const c of calls) {
    for (const turn of sellerTurns(c)) {
      const w = words(turn.text)
      for (let n = 2; n <= 4; n++) {
        for (let i = 0; i + n <= w.length; i++) {
          const gram = w.slice(i, i + n)
          if (STOP.has(gram[0]) || STOP.has(gram[n - 1]) || gram.some((g) => names.has(g))) continue
          const key = gram.join(' ')
          const byCall = found.get(key) ?? new Map<string, Example>()
          if (!byCall.has(c.id)) byCall.set(c.id, { callId: c.id, quote: turn.text, at: formatTime(turn.start) })
          found.set(key, byCall)
        }
      }
    }
  }
  return found
}

function tally(calls: PatternCall[], pick: (c: PatternCall) => string[]): Tally[] {
  const map = new Map<string, { label: string; ids: Set<string>; won: Set<string> }>()
  for (const c of calls) {
    for (const raw of pick(c)) {
      const label = raw.trim().replace(/[.\s]+$/, '')
      if (!label) continue
      const key = label.toLowerCase()
      const t = map.get(key) ?? { label, ids: new Set(), won: new Set() }
      t.ids.add(c.id)
      if (c.lead_status === 'won') t.won.add(c.id)
      map.set(key, t)
    }
  }
  return [...map.values()]
    .map((t) => ({ label: t.label, calls: t.ids.size, won: t.won.size, wonRate: t.won.size / t.ids.size }))
    .sort((a, b) => b.calls - a.calls || b.wonRate - a.wonRate)
}

/**
 * Vad i säljarens repliker som hänger ihop med bra samtal. Enkel jämförelse,
 * inte statistik: andel bra samtal med frasen mot utan, och hur många samtal det bygger på.
 */
export function findPatterns(all: PatternCall[], limit = 4): PatternReport {
  const calls = all.filter((c) => c.analysis && sellerTurns(c).length > 0)
  const analysed = all.filter((c) => c.analysis)

  const grams = [...phrases(calls).entries()]
    .filter(([, hits]) => hits.size >= MIN_CALLS && hits.size < calls.length)
    .map(([key, hits]) => ({ p: measure(key, key, 'phrase', hits, calls), ids: [...hits.keys()].sort().join() }))
    .filter(({ p }) => p.lift !== 0)
    // Längst först, så att den fullständiga frasen vinner över sina delar.
    .sort((a, b) => b.p.key.split(' ').length - a.p.key.split(' ').length)

  // Överlappande fraser i exakt samma samtal är samma mönster. Bara den längsta behålls.
  const kept: Pattern[] = []
  const taken: { ids: string; words: string[] }[] = []
  for (const { p, ids } of grams) {
    const w = p.key.split(' ')
    if (taken.some((t) => t.ids === ids && t.words.some((x) => w.includes(x)))) continue
    taken.push({ ids, words: w })
    kept.push(p)
  }

  // Starkast skillnad först, och vid lika mer underlag först.
  const rank = (a: Pattern, b: Pattern) => Math.abs(b.lift) - Math.abs(a.lift) || b.present - a.present
  const helps = kept
    .filter((p) => p.lift > 0)
    .sort(rank)
    .slice(0, limit)
  const hurts = kept
    .filter((p) => p.lift < 0)
    .sort(rank)
    .slice(0, limit)

  const behaviours = BEHAVIOURS.map((b) => {
    const hits = new Map<string, Example>()
    for (const c of calls) {
      const turn = sellerTurns(c).find((t) => b.test(t.text, c))
      if (turn) hits.set(c.id, { callId: c.id, quote: turn.text, at: formatTime(turn.start) })
    }
    return measure(b.key, b.label, 'behaviour', hits, calls)
  })

  return {
    total: calls.length,
    good: calls.filter(isGood).length,
    helps,
    hurts,
    behaviours,
    objections: tally(analysed, (c) => c.analysis?.objections ?? []).slice(0, 6),
    competitors: tally(analysed, (c) => c.analysis?.competitors ?? []).slice(0, 6),
  }
}
