/**
 * Samtalsrevisionen: en omgång inspelade säljsamtal som sammanställs i en
 * rapport. Typerna delas av servern, rapporten och uppladdningen i webbläsaren.
 */

export type AuditStatus = 'collecting' | 'processing' | 'done'

export const AUDIT_STATUS_LABELS: Record<AuditStatus, string> = {
  collecting: 'Samlar in',
  processing: 'Analyseras',
  done: 'Klar',
}

/** Högst så här många filer per omgång i uppladdningen. */
export const AUDIT_MAX_FILES = 50

export interface Audit {
  id: string
  name: string
  status: AuditStatus
  created_by: string | null
  share_token: string | null
  created_at: string
  finished_at: string | null
}

/** Revisionen i listan, med det som hittades. */
export interface AuditSummary extends Audit {
  calls: number
  analysed: number
  /** Förlorat plus på spel, som i läckflödet. */
  found: number
  /** Påhittat exempel i exempelläget. */
  example: boolean
}

/** Ett samtals läge i uppladdningen, från servern. */
export interface AuditCallProgress {
  id: string
  file_name: string
  status: 'uploaded' | 'transcribing' | 'analyzing' | 'done' | 'failed'
  error: string | null
}
