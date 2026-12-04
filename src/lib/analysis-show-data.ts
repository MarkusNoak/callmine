import { curvePoints } from '@/components/calls/call-timeline'
import type { ShowData, ShowTurn } from '@/lib/analysis-show'
import type { Call } from '@/types'

// Långa samtal visas som ett utdrag: början och replikerna runt varje signal.
const MAX_TURNS = 24
const MAX_CHARS = 240

const clip = (text: string) => (text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS - 1).trimEnd()}…` : text)

/**
 * Gör om ett analyserat samtal till det showen spelar upp. Allt kommer ur
 * analysen: signalerna, chansen till affär och värdet hittas inte på här.
 */
export function toShowData(call: Call, kind: ShowData['kind'], opts: { link?: boolean } = {}): ShowData {
  const analysis = call.analysis
  const turns = call.transcript ?? []
  const signals = analysis?.signals ?? []
  const score = call.score ?? analysis?.score ?? 0
  const { base, points } = curvePoints(signals, score)
  const seller = analysis?.seller_speaker ?? turns[0]?.speaker
  const duration = Math.max(call.duration_seconds ?? 0, ...turns.map((t) => t.end), 1)

  let keep = turns.map((_, i) => i)
  if (turns.length > MAX_TURNS) {
    const set = new Set([0, 1, 2])
    for (const p of points) {
      let idx = 0
      turns.forEach((t, j) => {
        if (t.start <= p.t) idx = j
      })
      set.add(idx)
      if (idx > 0) set.add(idx - 1)
    }
    keep = [...set].filter((i) => i < turns.length).sort((a, b) => a - b).slice(0, MAX_TURNS)
  }
  const shown: ShowTurn[] = []
  keep.forEach((i, n) => {
    if (n > 0 && i !== keep[n - 1] + 1) shown.push({ seller: false, start: turns[i].start, end: turns[i].start, text: '', gap: true })
    const t = turns[i]
    shown.push({ seller: t.speaker === seller, start: t.start, end: t.end, text: clip(t.text) })
  })

  return {
    kind,
    id: kind === 'real' || opts.link ? call.id : null,
    isLead: call.is_lead,
    title: analysis?.company ?? call.file_name,
    duration,
    base,
    score,
    value: call.deal_value ?? analysis?.estimated_value_sek ?? 0,
    turns: shown,
    signals: points.map((p) => ({ type: p.type, t: p.t, v: p.v, delta: p.delta, quote: p.quote })),
    opener: analysis?.suggested_opener || null,
  }
}
