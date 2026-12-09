import type { Analysis } from '@/lib/analyze'
import type { VoiceMetrics } from '@/lib/voice-metrics'

export type CallStatus =
  | 'uploaded'
  | 'transcribing'
  | 'analyzing'
  | 'done'
  | 'failed'

export type LeadStatus = 'new' | 'contacted' | 'won' | 'lost' | 'dismissed'

export const LEAD_STATUSES: LeadStatus[] = [
  'new',
  'contacted',
  'won',
  'lost',
  'dismissed',
]

/** Ett sammanhängande stycke tal från en talare. */
export interface Turn {
  speaker: string
  start: number
  end: number
  text: string
}

export interface Call {
  id: string
  created_at: string
  file_name: string
  /** null när ljudet gallrats, tom för mejl. */
  storage_path: string | null
  status: CallStatus
  error: string | null
  language: string | null
  duration_seconds: number | null
  transcript: Turn[] | null
  voice_metrics: VoiceMetrics | null
  analysis: Analysis | null
  score: number | null
  is_lead: boolean
  lead_status: LeadStatus
  source: 'upload' | 'telephony' | 'email'
  external_id: string | null
  seller_name: string | null
  seller_email: string | null
  customer_phone: string | null
  deal_value: number | null
  lead_status_changed_at: string | null
  crm_ref: string | null
}

/** Samtal utan de tunga fälten, för listor. */
export type CallRow = Omit<Call, 'transcript' | 'voice_metrics'>

export type AgentId =
  | 'slack'
  | 'crm'
  | 'followup'
  | 'quote'
  | 'churn'
  | 'nudge'
  | 'briefing'
  | 'coach'
  | 'mail'
  | 'booking'

export type AgentRunStatus = 'done' | 'needs_approval' | 'skipped' | 'failed'

export interface AgentRun {
  id: string
  created_at: string
  call_id: string | null
  agent: AgentId
  status: AgentRunStatus
  summary: string
  payload: Record<string, unknown> | null
}
