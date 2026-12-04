import type { CallStatus, LeadStatus } from '@/types'

export function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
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
  not_sold: 'Ingen affär',
  follow_up_booked: 'Uppföljning bokad',
  unclear: 'Oklart utfall',
}
