import type { Analysis } from '@/lib/analyze'
import { OUTCOME_LABELS, SIGNAL_LABELS, stockholmDay } from '@/lib/utils'
import type { CallRow, LeadStatus } from '@/types'

/**
 * Samtal grupperade per kund, för kundens tidslinje. Nyckeln är bolagsnamnet
 * normaliserat, så att "Nordvik Bygg AB" och "Nordvik bygg" blir samma kund.
 */

// Bolagsformer som inte skiljer kunder åt. Ord för ord, eftersom \b inte förstår å, ä och ö.
const SUFFIXES = new Set(['ab', 'aktiebolag', 'hb', 'kb', 'handelsbolag', 'kommanditbolag', 'publ'])

export function normaliseName(name: string) {
  return name
    .normalize('NFC')
    .toLowerCase()
    .replace(/&/g, ' och ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !SUFFIXES.has(w))
    .join(' ')
}

/** Kundnyckeln: bolaget, annars kontakten, annars telefonnumret. Utan något av dem finns ingen kund. */
export function customerKey(c: Pick<CallRow, 'analysis' | 'customer_phone'>): string | null {
  const company = c.analysis?.company && normaliseName(c.analysis.company)
  if (company) return company.replace(/ /g, '-')
  const contact = c.analysis?.customer_name && normaliseName(c.analysis.customer_name)
  if (contact) return `kontakt-${contact.replace(/ /g, '-')}`
  const digits = c.customer_phone?.replace(/\D/g, '')
  return digits ? `tel-${digits}` : null
}

export const customerHref = (key: string) => `/kunder/${encodeURIComponent(key)}`

/** Parametern kan komma kodad eller avkodad beroende på var länken skapades. */
export function decodeKey(raw: string) {
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

// Vilken signal som får färga pricken: det som betyder mest för nästa samtal först.
const STRENGTH = ['buying_signal', 'churn_risk', 'missed_close', 'upsell', 'cross_sell']

export function strongestSignal(signals: Analysis['signals'] | undefined) {
  if (!signals?.length) return null
  const rank = (t: string) => {
    const i = STRENGTH.indexOf(t)
    return i < 0 ? STRENGTH.length : i
  }
  return [...signals].sort((a, b) => rank(a.type) - rank(b.type))[0]
}

const isOpen = (c: CallRow) => c.status === 'done' && c.is_lead && (c.lead_status === 'new' || c.lead_status === 'contacted')

/** Kort utfall till etiketten i tidslinjen. */
export function shortOutcome(c: CallRow) {
  if (c.lead_status === 'won') return 'Affär'
  if (c.lead_status === 'lost') return 'Ingen affär'
  if (c.analysis?.outcome === 'sold') return 'Affär i samtalet'
  if (c.analysis?.outcome === 'follow_up_booked') return 'Uppföljning bokad'
  const top = strongestSignal(c.analysis?.signals)
  return top ? (SIGNAL_LABELS[top.type] ?? top.type) : (OUTCOME_LABELS[c.analysis?.outcome ?? 'unclear'] ?? 'Samtal')
}

export interface CustomerEvent {
  callId: string
  status: Extract<LeadStatus, 'won' | 'lost'>
  at: string
  value: number | null
}

export interface CallStep {
  call: CallRow
  n: number
  delta: number | null
  newSignals: string[]
  goneSignals: string[]
  statusChange: LeadStatus | null
}

export interface Customer {
  key: string
  company: string
  contact: string | null
  phone: string | null
  sellers: string[]
  /** Analyserade samtal, äldst först. */
  calls: CallRow[]
  openValue: number
  latest: CallRow
  firstAt: string
  lastAt: string
  events: CustomerEvent[]
}

const scored = (c: CallRow) => c.status === 'done' && c.analysis != null

function build(key: string, all: CallRow[]): Customer {
  const calls = [...all].sort((a, b) => a.created_at.localeCompare(b.created_at))
  const latest = calls[calls.length - 1]
  const named = [...calls].reverse()
  const company = named.find((c) => c.analysis?.company)?.analysis?.company ?? named.find((c) => c.analysis?.customer_name)?.analysis?.customer_name
  return {
    key,
    company: company ?? latest.customer_phone ?? latest.file_name,
    contact: named.find((c) => c.analysis?.customer_name)?.analysis?.customer_name ?? null,
    phone: named.find((c) => c.customer_phone)?.customer_phone ?? null,
    sellers: [...new Set(named.map((c) => c.seller_name).filter((s): s is string => !!s))],
    calls,
    openValue: calls.filter(isOpen).reduce((s, c) => s + (c.deal_value ?? 0), 0),
    latest,
    firstAt: calls[0].created_at,
    lastAt: latest.created_at,
    events: calls
      .filter((c) => c.lead_status === 'won' || c.lead_status === 'lost')
      .map((c) => ({
        callId: c.id,
        status: c.lead_status as 'won' | 'lost',
        at: c.lead_status_changed_at ?? c.created_at,
        value: c.deal_value,
      })),
  }
}

/** Alla kunder med minst ett analyserat samtal, senast kontaktad först. */
export function groupCustomers(rows: CallRow[]): Customer[] {
  const groups = new Map<string, CallRow[]>()
  for (const c of rows) {
    if (!scored(c)) continue
    const key = customerKey(c)
    if (!key) continue
    groups.set(key, [...(groups.get(key) ?? []), c])
  }
  return [...groups.entries()].map(([key, calls]) => build(key, calls)).sort((a, b) => b.lastAt.localeCompare(a.lastAt))
}

export function findCustomer(rows: CallRow[], key: string): Customer | null {
  const k = decodeKey(key)
  const calls = rows.filter((c) => scored(c) && customerKey(c) === k)
  return calls.length ? build(k, calls) : null
}

/** Vad som ändrats sedan förra samtalet: chansen, signalerna och leadets status. */
export function callSteps(customer: Customer): CallStep[] {
  return customer.calls.map((call, i) => {
    const prev = customer.calls[i - 1]
    const types = new Set(call.analysis?.signals.map((s) => s.type) ?? [])
    const before = new Set(prev?.analysis?.signals.map((s) => s.type) ?? [])
    return {
      call,
      n: i + 1,
      delta: prev && call.score != null && prev.score != null ? call.score - prev.score : null,
      newSignals: [...types].filter((t) => !before.has(t)),
      goneSignals: prev ? [...before].filter((t) => !types.has(t)) : [],
      statusChange: call.lead_status !== 'new' && call.lead_status !== prev?.lead_status ? call.lead_status : null,
    }
  })
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

/** "14 jul", i svensk tid. */
export function shortDate(iso: string) {
  const [, m, d] = stockholmDay(iso).split('-').map(Number)
  return `${d} ${MONTHS[m - 1]}`
}

export interface TimeAxis {
  start: number
  end: number
  now: number
  months: { at: number; label: string; year: number | null }[]
  weeks: number[]
  days: number[]
}

const DAY = 86_400_000

/**
 * Tidsaxeln för kundens tidslinje: från första samtalets månad till och med
 * innevarande månad, med månader, veckor och dagar som gradering.
 */
export function timeAxis(dates: string[]): TimeAxis {
  const now = Date.now()
  const times = [...dates.map((d) => new Date(d).getTime()), now]
  const first = new Date(Math.min(...times))
  const last = new Date(Math.max(...times))
  const endMonth = last.getUTCFullYear() * 12 + last.getUTCMonth() + 1
  // Minst tre månader bakåt, så att ett ensamt samtal inte hamnar i kanten med tomma framtidsmånader.
  const startMonth = Math.min(first.getUTCFullYear() * 12 + first.getUTCMonth(), endMonth - 3)
  const monthAt = (m: number) => Date.UTC(Math.floor(m / 12), m % 12, 1)
  const start = monthAt(startMonth)
  const end = monthAt(endMonth)
  const months: TimeAxis['months'] = []
  for (let m = startMonth; m < endMonth; m++) {
    // Året skrivs ut vid årsskiftet och på första månaden.
    months.push({ at: monthAt(m), label: MONTHS[m % 12], year: m % 12 === 0 || m === startMonth ? Math.floor(m / 12) : null })
  }
  const days: number[] = []
  const weeks: number[] = []
  // Dagstrecken blir bara brus när historiken är längre än ungefär ett halvår.
  const fine = end - start <= 200 * DAY
  for (let t = start; t < end; t += DAY) {
    if (new Date(t).getUTCDate() === 1) continue
    if (new Date(t).getUTCDay() === 1) weeks.push(t)
    else if (fine) days.push(t)
  }
  return { start, end, now, months, weeks, days }
}
