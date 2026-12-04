import 'server-only'
import type { listCallMetrics } from './data'

export type Row = Awaited<ReturnType<typeof listCallMetrics>>[number]

export const sellerMetrics = (c: Row) => c.voice_metrics?.speakers.find((s) => s.speaker === c.analysis?.seller_speaker)
export const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

/** Snitt av säljarens mått över en grupp samtal. */
export function profile(calls: Row[]) {
  const m = calls.map(sellerMetrics).filter((x) => x != null)
  return {
    n: calls.length,
    talk: avg(m.map((x) => x.talkShare)),
    wpm: avg(m.map((x) => x.wordsPerMinute)),
    interruptions: avg(m.map((x) => x.interruptions)),
    latency: avg(m.map((x) => x.avgResponseLatency)),
  }
}

