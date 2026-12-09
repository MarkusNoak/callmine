import 'server-only'
import type { Analysis } from '@/lib/analyze'
import { avg, sellerMetrics } from '@/lib/coach'
import { customerKey } from '@/lib/customers'
import { callValue, leakFlow, type LeakFlow } from '@/lib/insights/leak'
import { findPatterns, type Tally } from '@/lib/insights/patterns'
import type { Call } from '@/types'
import type { Audit } from './types'

/**
 * Rapporten för en samtalsrevision, räknad på revisionens samtal. Återanvänder
 * läckflödet (leak.ts) för beloppen och mönstren (patterns.ts) för invändningar
 * och konkurrenter, så att siffrorna stämmer med resten av appen.
 * Inget hämtas här, och allt som returneras går att skicka till webbläsaren.
 */

/** Samtal utan transkript: rapporten behöver bara analysen och samtalsmåtten. */
export type AuditCall = Omit<Call, 'transcript'>

type SignalType = Analysis['signals'][number]['type']

export interface CallToday {
  callId: string
  /** Bolaget, annars kontakten, annars filnamnet. */
  customer: string
  /** Kontaktpersonen, om bolaget är rubriken. */
  contact: string | null
  seller: string | null
  type: SignalType
  quote: string
  value: number
  score: number
  why: string
  opener: string
}

export interface MissedClose {
  callId: string
  customer: string
  seller: string | null
  quote: string
  value: number
}

export interface SellerTalk {
  name: string
  calls: number
  /** Säljarens snittandel av taltiden, 0–1. Null utan samtalsmått. */
  talkShare: number | null
  /** Samtal med samtalsmått, underlaget för talandelen. */
  measured: number
  signalCalls: number
}

export interface AuditReport {
  audit: Audit
  /** Exempelrevisionen i exempelläget. */
  example: boolean
  total: number
  analysed: number
  pending: number
  failed: number
  /** Analyserade samtal med köpsignal, merförsäljning eller missat avslut. */
  buyingCalls: number
  buyingShare: number
  flow: LeakFlow
  callToday: CallToday[]
  objections: Tally[]
  competitors: Tally[]
  missedCloses: { count: number; value: number; items: MissedClose[] }
  /** Bara när revisionen har samtal från fler än en säljare. */
  sellers: SellerTalk[]
}

const BUYING: SignalType[] = ['buying_signal', 'upsell', 'cross_sell', 'missed_close']
/** Citatet i "Ring i dag" ska helst vara kundens egna ord. Det missade avslutet är säljarens. */
const QUOTE_ORDER: SignalType[] = ['buying_signal', 'upsell', 'cross_sell', 'churn_risk', 'missed_close']

export const customerName = (c: AuditCall) => c.analysis?.company || c.analysis?.customer_name || c.file_name

const isOpen = (c: AuditCall) => c.lead_status === 'new' || c.lead_status === 'contacted'
/** Förväntat värde: kronor gånger chansen att ett nytt samtal ger något. */
const expected = (c: AuditCall) => callValue(c) * ((c.score ?? 0) / 100)

function callToday(calls: AuditCall[], limit: number): CallToday[] {
  const best = new Map<string, AuditCall>()
  for (const c of calls) {
    if (!c.is_lead || !isOpen(c) || !c.analysis?.signals.length) continue
    // En kund ska bara stå en gång: det samtal som är värt mest.
    const key = customerKey(c) ?? c.id
    const prev = best.get(key)
    if (!prev || expected(c) > expected(prev)) best.set(key, c)
  }
  return [...best.values()]
    .sort((a, b) => expected(b) - expected(a) || (b.score ?? 0) - (a.score ?? 0))
    .slice(0, limit)
    .map((c) => {
      const a = c.analysis!
      const signal = QUOTE_ORDER.map((t) => a.signals.find((s) => s.type === t)).find(Boolean) ?? a.signals[0]
      return {
        callId: c.id,
        customer: customerName(c),
        contact: a.company && a.customer_name ? a.customer_name : null,
        seller: c.seller_name,
        type: signal.type,
        quote: signal.quote,
        value: callValue(c),
        score: c.score ?? 0,
        why: a.why_lead,
        opener: a.suggested_opener,
      }
    })
}

function missedCloses(calls: AuditCall[]) {
  const hits = calls.flatMap((c) => {
    const s = c.analysis?.signals.find((x) => x.type === 'missed_close')
    return s ? [{ callId: c.id, customer: customerName(c), seller: c.seller_name, quote: s.quote, value: callValue(c) }] : []
  })
  return {
    count: hits.length,
    value: hits.reduce((s, h) => s + h.value, 0),
    items: hits.sort((a, b) => b.value - a.value).slice(0, 4),
  }
}

function sellers(calls: AuditCall[]): SellerTalk[] {
  const names = [...new Set(calls.map((c) => c.seller_name).filter((n): n is string => Boolean(n)))]
  if (names.length < 2) return []
  return names
    .map((name) => {
      const mine = calls.filter((c) => c.seller_name === name)
      const shares = mine.map(sellerMetrics).filter((m) => m != null).map((m) => m.talkShare)
      return {
        name,
        calls: mine.length,
        talkShare: shares.length ? avg(shares) : null,
        measured: shares.length,
        signalCalls: mine.filter((c) => c.analysis?.signals.some((s) => BUYING.includes(s.type))).length,
      }
    })
    .sort((a, b) => (b.talkShare ?? -1) - (a.talkShare ?? -1) || b.calls - a.calls)
}

export function buildAuditReport(audit: Audit, calls: AuditCall[], opts: { example?: boolean; now?: Date } = {}): AuditReport {
  const done = calls.filter((c) => c.status === 'done' && c.analysis)
  const buying = done.filter((c) => c.analysis!.signals.some((s) => BUYING.includes(s.type)))
  // Mönstren behöver inte transkripten för invändningar och konkurrenter.
  const patterns = findPatterns(done.map((c) => ({ ...c, transcript: null })))

  return {
    audit,
    example: opts.example ?? false,
    total: calls.length,
    analysed: done.length,
    pending: calls.filter((c) => c.status !== 'done' && c.status !== 'failed').length,
    failed: calls.filter((c) => c.status === 'failed').length,
    buyingCalls: buying.length,
    buyingShare: done.length ? buying.length / done.length : 0,
    flow: leakFlow(done, opts.now),
    callToday: callToday(done, 5),
    objections: patterns.objections.slice(0, 5),
    competitors: patterns.competitors.slice(0, 5),
    missedCloses: missedCloses(done),
    sellers: sellers(done),
  }
}
