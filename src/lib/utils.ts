import type { CallStatus, LeadStatus } from '@/types'

export function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatMoney(amount: number) {
  return `${Math.round(amount).toLocaleString('sv-SE')} kr`
}

/** Ett tal med decimalkomma och mellanslag som tusentalsavgränsare, som i sv-SE. */
export function formatNumber(value: number, digits = 0) {
  return value.toLocaleString('sv-SE', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function formatClock(iso: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Stockholm',
  }).format(new Date(iso))
}

/** Datumdelen i svensk tid, för att jämföra "idag" och "denna månad". */
export function stockholmDay(iso: string | Date) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' }).format(
    new Date(iso),
  )
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Europe/Stockholm',
  }).format(new Date(iso))
}

export const STATUS_LABELS: Record<CallStatus, string> = {
  uploaded: 'Uppladdad',
  transcribing: 'Transkriberas',
  analyzing: 'Analyseras',
  done: 'Klar',
  failed: 'Misslyckades',
}

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: 'Ny',
  contacted: 'Kontaktad',
  won: 'Affär',
  lost: 'Ingen affär',
  dismissed: 'Avfärdad',
}

export const SIGNAL_LABELS: Record<string, string> = {
  missed_close: 'Missat avslut',
  buying_signal: 'Köpsignal',
  upsell: 'Merförsäljning',
  cross_sell: 'Korsförsäljning',
  churn_risk: 'Churnrisk',
}

export const OUTCOME_LABELS: Record<string, string> = {
  sold: 'Affär i samtalet',
  not_sold: 'Ingen affär i samtalet',
  follow_up_booked: 'Uppföljning bokad',
  unclear: 'Oklart utfall',
}

/** Färg per signaltyp, som CSS-variabel. */
export const SIGNAL_COLORS: Record<string, string> = {
  missed_close: 'var(--color-miss)',
  buying_signal: 'var(--color-buy)',
  upsell: 'var(--color-up)',
  cross_sell: 'var(--color-up)',
  churn_risk: 'var(--color-churn)',
}
