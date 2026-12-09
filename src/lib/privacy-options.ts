/**
 * Gallringstiderna som går att välja på /integritet. Delas av sidan,
 * väljaren i webbläsaren och API:t, så att bara de här värdena kan sparas.
 * null betyder "Spara" (ingen automatisk gallring).
 */

export const AUDIO_RETENTION_OPTIONS = [7, 30, 90, 365, null] as const
export const TRANSCRIPT_RETENTION_OPTIONS = [90, 365, null] as const

export type AudioRetention = (typeof AUDIO_RETENTION_OPTIONS)[number]
export type TranscriptRetention = (typeof TRANSCRIPT_RETENTION_OPTIONS)[number]

export function retentionLabel(days: number | null) {
  if (days == null) return 'Spara'
  if (days === 365) return 'Ett år'
  return `${days} dagar`
}

/** Ordet som bekräftar en radering, utöver kundens namn. */
export const CONFIRM_WORD = 'RADERA'

/** Om det inskrivna bekräftar raderingen: "RADERA" eller namnet, utan hänsyn till skiftläge och mellanslag. */
export function confirms(typed: string, name?: string | null) {
  const norm = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
  const t = norm(typed)
  if (!t) return false
  return t === norm(CONFIRM_WORD) || (!!name && t === norm(name))
}

export type PrivacyAction = 'purge_audio' | 'purge_transcript' | 'delete_call' | 'delete_customer' | 'retention_changed'

export const PRIVACY_ACTION_LABELS: Record<PrivacyAction, string> = {
  purge_audio: 'Ljud gallrat',
  purge_transcript: 'Transkript gallrade',
  delete_call: 'Samtal raderat',
  delete_customer: 'Kund raderad',
  retention_changed: 'Gallringstider ändrade',
}
