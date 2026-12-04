import { stockholmDay } from '@/lib/utils'
import type { CallRow } from '@/types'

export interface Forecast {
  /** Månadens namn på svenska, t.ex. "december". */
  month: string
  /** Dag i månaden i dag, 1-baserad, och antal dagar i månaden. */
  day: number
  daysInMonth: number
  daysLeft: number
  /** Vunnet hittills i månaden. */
  won: number
  wonCount: number
  /** Väntat värde av öppna leads, viktat med poäng och träffsäkerhet. */
  open: { value: number; count: number; pipeline: number }
  /** Nya leads i nuvarande takt resten av månaden. */
  runRate: { value: number; leadsPerDay: number; avgValue: number; leadsAhead: number }
  /** Hur väl poängen träffat hittills: utfall delat med förutsägelse. */
  calibration: { factor: number; won: number; decided: number; trusted: boolean }
  expected: number
  low: number
  high: number
  /** Ackumulerat vunnet per dag, index 0 är den första. */
  daily: number[]
}

/** Andel av månadens nya leads som hinner bli affär innan månaden är slut. Grov schablon. */
export const CLOSE_IN_MONTH = 0.25

// Fem tänkta avgjorda leads med träffsäkerhet 1, så att några få utfall inte svänger prognosen.
const PRIOR = 5
// Ungefär ett 80-procentigt intervall.
const Z = 1.28

const isRisk = (c: CallRow) => c.analysis?.signals.some((s) => s.type === 'churn_risk') ?? false
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/**
 * Var månaden landar i nuvarande takt: vunnet hittills, plus öppna leads
 * viktade med poängen, plus nya leads i samma takt som hittills i månaden.
 */
export function forecastMonth(calls: CallRow[], now: Date = new Date()): Forecast {
  const today = stockholmDay(now)
  const [y, m, d] = today.split('-').map(Number)
  const monthKey = today.slice(0, 7)
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const daysLeft = daysInMonth - d
  const month = new Intl.DateTimeFormat('sv-SE', { month: 'long', timeZone: 'Europe/Stockholm' }).format(now)

  const leads = calls.filter((c) => c.status === 'done' && c.is_lead)
  const value = (c: CallRow) => c.deal_value ?? 0
  // Churnrisker är värde som kan försvinna, inte nya intäkter, så de räknas inte in.
  const sales = leads.filter((c) => !isRisk(c))

  // Träffsäkerheten: hur ofta avgjorda leads blev affär jämfört med vad poängen sa.
  const decided = sales.filter((c) => c.lead_status === 'won' || c.lead_status === 'lost')
  const wonAll = decided.filter((c) => c.lead_status === 'won').length
  const predicted = decided.reduce((s, c) => s + (c.score ?? 0) / 100, 0)
  const ratio = predicted > 0 ? wonAll / predicted : 1
  // Under tre utfall är träffsäkerheten bara brus, så poängen används då som den är.
  const trusted = decided.length >= 3
  const factor = trusted ? clamp((decided.length * ratio + PRIOR) / (decided.length + PRIOR), 0.5, 1.5) : 1
  const p = (c: CallRow) => clamp(((c.score ?? 0) / 100) * factor, 0, 1)

  const wonDay = (c: CallRow) => stockholmDay(c.lead_status_changed_at ?? c.created_at)
  const wonMonth = sales.filter((c) => c.lead_status === 'won' && wonDay(c).startsWith(monthKey))
  const won = wonMonth.reduce((s, c) => s + value(c), 0)

  const daily = Array.from({ length: d }, () => 0)
  for (const c of wonMonth) {
    const i = Number(wonDay(c).slice(8, 10)) - 1
    if (i >= 0 && i < d) daily[i] += value(c)
  }
  for (let i = 1; i < daily.length; i++) daily[i] += daily[i - 1]

  const openLeads = sales.filter((c) => c.lead_status === 'new' || c.lead_status === 'contacted')
  const openValue = openLeads.reduce((s, c) => s + value(c) * p(c), 0)
  // Varje lead är ett ja eller nej, så spridningen följer av sannolikheten.
  const openVar = openLeads.reduce((s, c) => s + value(c) ** 2 * p(c) * (1 - p(c)), 0)

  const fresh = sales.filter((c) => stockholmDay(c.created_at).startsWith(monthKey))
  const leadsPerDay = fresh.length / d
  const avgValue = fresh.length ? fresh.reduce((s, c) => s + value(c) * p(c), 0) / fresh.length : 0
  const leadsAhead = leadsPerDay * daysLeft
  const runValue = leadsAhead * avgValue * CLOSE_IN_MONTH
  // Takten bygger på få leads i början av månaden, så spridningen krymper först när fler hittats.
  const runSd = runValue / Math.sqrt(Math.max(1, fresh.length))

  const ahead = openValue + runValue
  const sd = Math.sqrt(openVar + runSd ** 2)
  const round = (x: number) => Math.round(x / 100) * 100

  return {
    month,
    day: d,
    daysInMonth,
    daysLeft,
    won,
    wonCount: wonMonth.length,
    open: { value: round(openValue), count: openLeads.length, pipeline: openLeads.reduce((s, c) => s + value(c), 0) },
    runRate: { value: round(runValue), leadsPerDay, avgValue, leadsAhead },
    calibration: { factor, won: wonAll, decided: decided.length, trusted },
    expected: round(won + ahead),
    low: round(won + Math.max(0, ahead - Z * sd)),
    high: round(won + ahead + Z * sd),
    daily,
  }
}
