import type { Call, Turn } from '@/types'

/**
 * Säljarens radar: sex mått ur samtalen, var och ett normaliserat till 0–100
 * där 100 är "bra". Bygger bara på fält som redan finns: voice_metrics,
 * analysens signaler och utfall, leadstatus och transkriptet.
 * Indikationer, inte facit.
 */

export type RadarCall = Pick<Call, 'id' | 'created_at' | 'status' | 'analysis' | 'voice_metrics' | 'lead_status' | 'is_lead'>
export type RadarTranscript = Pick<Call, 'id' | 'transcript' | 'analysis'>

export type AxisKey = 'talk' | 'questions' | 'tempo' | 'close' | 'followup' | 'listen'

export interface RadarAxis {
  key: AxisKey
  label: string
  /** 0–100, eller null när underlaget saknas. */
  value: number | null
  /** Råvärdet i klartext, t.ex. "44 %" eller "2 av 3". */
  display: string
  /** Vad "bra" betyder för axeln. */
  good: string
  /** Antal samtal axeln bygger på. */
  n: number
}

/** Idealisk talandel för säljaren, och hur långt ifrån den som fortfarande räknas som fullt. */
export const IDEAL_TALK = 0.43
const TALK_SLACK = 0.03
const TALK_ZERO = 0.25
/** Andel säljarrepliker med en fråga som ger full pott. */
const QUESTION_TARGET = 0.4
/** Tempo i ord per minut som räknas som lagom. */
const TEMPO_LOW = 140
const TEMPO_HIGH = 170
/** Avbrott per samtal som ger noll. */
const INTERRUPTIONS_ZERO = 5
/** Ett lead måste ha fått två dygn på sig innan uppföljningen bedöms. */
const FOLLOWUP_GRACE_MS = 48 * 3_600_000

const OPPORTUNITY = new Set(['buying_signal', 'upsell', 'cross_sell', 'missed_close'])

export const AXES: { key: AxisKey; label: string; good: string }[] = [
  { key: 'talk', label: 'Talandel', good: `Säljaren står för omkring ${Math.round(IDEAL_TALK * 100)} % av taltiden. Både mer och mindre drar ner.` },
  { key: 'questions', label: 'Frågor', good: `Minst ${Math.round(QUESTION_TARGET * 100)} % av säljarens repliker innehåller en fråga.` },
  { key: 'tempo', label: 'Tempo', good: `${TEMPO_LOW}–${TEMPO_HIGH} ord per minut. Snabbare eller långsammare drar ner.` },
  { key: 'close', label: 'Avslutsförsök', good: 'När kunden visar köpvilja ber säljaren om nästa steg i stället för att lämna det öppet.' },
  { key: 'followup', label: 'Uppföljning', good: 'Leads äldre än två dygn är kontaktade eller avgjorda, inte kvar som nya.' },
  { key: 'listen', label: 'Lyssnande', good: `Inga avbrott. Varje avbrott per samtal drar ${100 / INTERRUPTIONS_ZERO} poäng.` },
]

const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)))
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)
const pct = (x: number) => `${Math.round(x * 100)} %`

const sellerSpeaker = (c: Pick<Call, 'voice_metrics' | 'analysis'>) =>
  c.voice_metrics?.speakers.find((s) => s.speaker === c.analysis?.seller_speaker)

/** Andel av säljarens repliker som innehåller en fråga. */
function questionShare(t: RadarTranscript): { asked: number; turns: number } {
  const mine = (t.transcript ?? []).filter((x: Turn) => x.speaker === t.analysis?.seller_speaker)
  return { asked: mine.filter((x) => x.text.includes('?')).length, turns: mine.length }
}

export const talkScore = (share: number) => clamp(100 - (Math.max(0, Math.abs(share - IDEAL_TALK) - TALK_SLACK) / (TALK_ZERO - TALK_SLACK)) * 100)
export const tempoScore = (wpm: number) => {
  const off = wpm < TEMPO_LOW ? TEMPO_LOW - wpm : wpm > TEMPO_HIGH ? wpm - TEMPO_HIGH : 0
  return clamp(100 - off * 2.5)
}

/**
 * Radarn för en grupp samtal: en säljare, eller hela teamet som skugga.
 * Ge alla klara samtal, inte bara de med röstmått: avslut och uppföljning
 * kräver inga röstmått, och samtal utan dem hoppas över på röstaxlarna.
 * `transcripts` behövs bara för frågeaxeln; saknas de blir axeln tom.
 */
export function radar(calls: RadarCall[], transcripts: RadarTranscript[] = [], now: number = Date.now()): RadarAxis[] {
  const done = calls.filter((c) => c.status === 'done' && c.analysis)
  const speakers = done.map(sellerSpeaker).filter((s) => s != null)

  // Talandel och tempo: snitt av säljarens mått.
  const talk = avg(speakers.map((s) => s.talkShare))
  const wpm = avg(speakers.map((s) => s.wordsPerMinute))
  const interruptions = avg(speakers.map((s) => s.interruptions))

  // Frågor: bara transkript från samma samtal.
  const ids = new Set(done.map((c) => c.id))
  const qs = transcripts.filter((t) => ids.has(t.id)).map(questionShare).filter((q) => q.turns > 0)
  const asked = qs.reduce((n, q) => n + q.asked, 0)
  const turns = qs.reduce((n, q) => n + q.turns, 0)
  const qShare = turns ? asked / turns : 0

  // Avslutsförsök: samtal med köpläge där säljaren inte lämnade avslutet.
  const chances = done.filter((c) => (c.analysis?.signals ?? []).some((s) => OPPORTUNITY.has(s.type)))
  const missed = chances.filter((c) => (c.analysis?.signals ?? []).some((s) => s.type === 'missed_close'))

  // Uppföljning: samtal med köpläge eller lead, äldre än två dygn, som gått vidare.
  const due = done.filter(
    (c) => (c.is_lead || chances.includes(c)) && now - new Date(c.created_at).getTime() > FOLLOWUP_GRACE_MS,
  )
  const handled = due.filter(
    (c) => c.lead_status !== 'new' || c.analysis?.outcome === 'sold' || c.analysis?.outcome === 'follow_up_booked',
  )

  const values: Record<AxisKey, { value: number | null; display: string; n: number }> = {
    talk: speakers.length ? { value: talkScore(talk), display: pct(talk), n: speakers.length } : { value: null, display: '–', n: 0 },
    questions: turns
      ? { value: clamp((qShare / QUESTION_TARGET) * 100), display: `${pct(qShare)} av replikerna`, n: qs.length }
      : { value: null, display: '–', n: 0 },
    tempo: speakers.length ? { value: tempoScore(wpm), display: `${Math.round(wpm)} ord/min`, n: speakers.length } : { value: null, display: '–', n: 0 },
    close: chances.length
      ? { value: clamp((1 - missed.length / chances.length) * 100), display: `${chances.length - missed.length} av ${chances.length}`, n: chances.length }
      : { value: null, display: '–', n: 0 },
    followup: due.length
      ? { value: clamp((handled.length / due.length) * 100), display: `${handled.length} av ${due.length}`, n: due.length }
      : { value: null, display: '–', n: 0 },
    listen: speakers.length
      ? {
          value: clamp(100 - (interruptions / INTERRUPTIONS_ZERO) * 100),
          display: `${interruptions.toFixed(1).replace('.', ',')} avbrott`,
          n: speakers.length,
        }
      : { value: null, display: '–', n: 0 },
  }

  return AXES.map((a) => ({ ...a, ...values[a.key] }))
}

/** Snittet av de axlar som har värde, för att sortera eller visa en siffra. */
export const radarScore = (axes: RadarAxis[]) => {
  const v = axes.map((a) => a.value).filter((x) => x != null)
  return v.length ? Math.round(avg(v)) : null
}
