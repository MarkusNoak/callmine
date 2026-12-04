import type { Turn } from '@/types'

export interface SpeakerMetrics {
  speaker: string
  talkSeconds: number
  /** Andel av total taltid, 0–1. */
  talkShare: number
  wordsPerMinute: number
  turns: number
  longestTurnSeconds: number
  /** Snittid i sekunder innan talaren svarar efter den andra parten. */
  avgResponseLatency: number
  /** Antal gånger talaren börjar prata innan den andra slutat. */
  interruptions: number
}

export interface Pause {
  /** Sekunder in i samtalet där tystnaden börjar. */
  at: number
  seconds: number
  /** Talaren som bryter tystnaden. */
  brokenBy: string
}

export interface VoiceMetrics {
  speakers: SpeakerMetrics[]
  /** Tystnader över tröskeln, längst först. */
  longPauses: Pause[]
}

const LONG_PAUSE_SECONDS = 2
const MAX_PAUSES = 8

const round = (n: number, decimals = 1) => {
  const f = 10 ** decimals
  return Math.round(n * f) / f
}

/**
 * Enkla samtalsmått från tidsstämplade talarturer: talandel, taltempo,
 * svarslatens, avbrott och långa pauser. Indikationer, inte fakta om avsikt.
 */
export function computeVoiceMetrics(turns: Turn[]): VoiceMetrics {
  const bySpeaker = new Map<
    string,
    {
      talk: number
      words: number
      turns: number
      longest: number
      latencies: number[]
      interruptions: number
    }
  >()
  const longPauses: Pause[] = []

  turns.forEach((turn, i) => {
    const s = bySpeaker.get(turn.speaker) ?? {
      talk: 0,
      words: 0,
      turns: 0,
      longest: 0,
      latencies: [],
      interruptions: 0,
    }
    const length = Math.max(0, turn.end - turn.start)
    s.talk += length
    s.words += turn.text.split(/\s+/).filter(Boolean).length
    s.turns += 1
    s.longest = Math.max(s.longest, length)

    const prev = turns[i - 1]
    if (prev) {
      const gap = turn.start - prev.end
      if (gap < 0) {
        s.interruptions += 1
      } else {
        s.latencies.push(gap)
        if (gap >= LONG_PAUSE_SECONDS) {
          longPauses.push({
            at: round(prev.end),
            seconds: round(gap),
            brokenBy: turn.speaker,
          })
        }
      }
    }
    bySpeaker.set(turn.speaker, s)
  })

  const totalTalk = [...bySpeaker.values()].reduce((sum, s) => sum + s.talk, 0)

  const speakers = [...bySpeaker.entries()].map(([speaker, s]) => ({
    speaker,
    talkSeconds: round(s.talk),
    talkShare: totalTalk > 0 ? round(s.talk / totalTalk, 2) : 0,
    wordsPerMinute: s.talk > 0 ? Math.round(s.words / (s.talk / 60)) : 0,
    turns: s.turns,
    longestTurnSeconds: round(s.longest),
    avgResponseLatency: s.latencies.length
      ? round(s.latencies.reduce((a, b) => a + b, 0) / s.latencies.length, 2)
      : 0,
    interruptions: s.interruptions,
  }))

  return {
    speakers,
    longPauses: longPauses
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, MAX_PAUSES),
  }
}
