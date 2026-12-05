import { correctedValue, type CallFeedback } from '@/lib/learning/types'
import type { Analysis } from '@/lib/analyze'
import type { LeadStatus } from '@/types'

/**
 * Historiken som läggs före transkriptet i analysen: några liknande samtal hos
 * samma bolag, vad som hände med dem och vad säljarna har rättat. Kort, så att
 * den kalibrerar analysen utan att ta över den. Ren funktion utan databas, så
 * att den går att använda med vilken modell som helst och testa för sig.
 */

export interface PastCall {
  created_at: string
  file_name: string
  analysis: Analysis
  lead_status: LeadStatus
  deal_value: number | null
  /** Den senaste återkopplingen per mål, se latestFeedback. */
  feedback: Pick<CallFeedback, 'kind' | 'target' | 'verdict' | 'correction'>[]
}

const LABELS: Record<string, string> = {
  missed_close: 'Missat avslut',
  buying_signal: 'Köpsignal',
  upsell: 'Merförsäljning',
  cross_sell: 'Korsförsäljning',
  churn_risk: 'Churnrisk',
}

const OUTCOMES: Record<LeadStatus, string> = {
  won: 'vunnen affär',
  lost: 'ingen affär',
  dismissed: 'avfärdad av säljaren',
  new: 'öppen, inget utfall än',
  contacted: 'kontaktad, inget utfall än',
}

const kr = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`
const clip = (s: string, max = 160) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

function ago(iso: string, now: Date) {
  const days = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 864e5))
  if (days === 0) return 'i dag'
  if (days === 1) return 'i går'
  if (days < 60) return `för ${days} dagar sedan`
  return `för ${Math.round(days / 30)} månader sedan`
}

function corrections(c: PastCall): string[] {
  const out: string[] = []
  for (const f of c.feedback) {
    if (f.kind === 'signal' && f.target.index !== undefined) {
      const s = c.analysis.signals[f.target.index]
      const name = `signal ${f.target.index + 1}${s ? ` (${LABELS[s.type] ?? s.type}, "${clip(s.quote, 80)}")` : ''}`
      out.push(f.verdict === 'correct' ? `${name} bekräftad` : `${name} markerad som fel`)
    } else if (f.kind === 'value') {
      if (f.verdict === 'correct') out.push('värdet bekräftat')
    } else if (f.kind === 'summary' || f.kind === 'transcript') {
      const what = f.kind === 'summary' ? 'sammanfattningen' : 'transkriptet'
      out.push(
        f.verdict === 'correct'
          ? `${what} bekräftad`
          : `${what} markerad som fel${f.correction?.text ? `: ${clip(f.correction.text, 120)}` : ''}`,
      )
    }
  }
  return out
}

function describe(c: PastCall, n: number, now: Date) {
  const a = c.analysis
  const who = a.company || a.customer_name || c.file_name
  const wrong = new Set(
    c.feedback.filter((f) => f.kind === 'signal' && f.verdict === 'wrong').map((f) => f.target.index),
  )
  const key = a.signals.find((_, i) => !wrong.has(i)) ?? a.signals[0]
  const fixed = correctedValue(c.feedback)
  const ai = a.estimated_value_sek
  const value =
    fixed != null
      ? `Rättat värde: ${kr(fixed)} (AI:ns uppskattning var ${kr(ai)})`
      : c.deal_value
        ? `Värde: ${kr(c.deal_value)}`
        : ai
          ? `AI:ns uppskattade värde: ${kr(ai)}`
          : 'Inget värde'
  const lines = [
    `${n}. ${who}${a.industry ? ` (${a.industry})` : ''}, ${ago(c.created_at, now)}`,
    `   Utfall: ${OUTCOMES[c.lead_status] ?? c.lead_status}. ${value}. AI:ns poäng: ${a.score} %.`,
    key && `   Nyckelcitat: "${clip(key.quote)}"`,
    a.signals.length
      ? `   Signaler: ${a.signals.map((s) => LABELS[s.type] ?? s.type).join(', ')}`
      : '   Signaler: inga',
  ]
  const fixes = corrections(c)
  if (fixes.length) lines.push(`   Säljarnas rättelser: ${fixes.join('; ')}`)
  return lines.filter(Boolean).join('\n')
}

/** Historiken som text, eller tom sträng när det inte finns några liknande samtal. */
export function formatHistory(calls: PastCall[], now = new Date()): string {
  if (!calls.length) return ''
  return [`Liknande samtal hos er och vad som hände:`, ...calls.map((c, i) => describe(c, i + 1, now))].join('\n\n')
}
