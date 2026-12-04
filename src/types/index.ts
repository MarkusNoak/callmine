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
  storage_path: string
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
}
