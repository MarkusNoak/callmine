import 'server-only'
import { after } from 'next/server'
import { processCall } from '@/lib/pipeline'
import { createAdminClient, RECORDINGS_BUCKET } from '@/lib/supabase/admin'
import type { ParsedCall, TelephonyProvider } from './types'

export const MAX_RECORDING_BYTES = 200 * 1024 * 1024

const EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/flac': 'flac',
  'audio/aac': 'aac',
}

export type IngestResult =
  | { status: 'created'; id: string }
  | { status: 'duplicate'; id: string }
  | { status: 'error'; error: string; httpStatus: number }

/**
 * Nyckeln i calls.external_id. Den allmänna webhooken behåller operatörens id
 * som det är (som tidigare), övriga får operatören som prefix.
 */
export const externalKey = (providerId: string, externalId: string) =>
  (providerId === 'generic' ? externalId : `${providerId}:${externalId}`).slice(0, 200)

interface AgentInfo {
  name?: string
  email?: string
}

/**
 * TELEPHONY_AGENT_MAP kopplar våra nummer eller anknytningar till säljare när
 * operatören inte skickar säljaren själv, t.ex.
 * {"+46701234567":{"name":"Anna","email":"anna@bolag.se"}}.
 */
function agentFor(call: ParsedCall): AgentInfo | null {
  const raw = process.env.TELEPHONY_AGENT_MAP
  if (!raw) return null
  try {
    const map = JSON.parse(raw) as Record<string, AgentInfo>
    const own = call.direction === 'outbound' ? call.from : call.direction === 'inbound' ? call.to : null
    return (own && map[own]) || (call.from && map[call.from]) || (call.to && map[call.to]) || null
  } catch {
    return null
  }
}

/** Kundens nummer är motpartens sida av samtalet. */
function customerPhone(call: ParsedCall) {
  if (call.direction === 'outbound') return call.to
  if (call.direction === 'inbound') return call.from
  return call.from ?? call.to
}

function extensionFor(type: string, url: string) {
  if (EXTENSIONS[type]) return EXTENSIONS[type]
  const fromPath = new URL(url).pathname.split('.').pop()?.toLowerCase() ?? ''
  return Object.values(EXTENSIONS).includes(fromPath) ? fromPath : 'mp3'
}

/**
 * Samma kedja som för uppladdade filer: hämta inspelningen, spara den i
 * lagringen under "<orgId>/", skapa samtalsraden och kör processCall efter svaret.
 */
export async function ingestCall(provider: TelephonyProvider, parsed: ParsedCall, orgId: string): Promise<IngestResult> {
  try {
    if (new URL(parsed.recordingUrl).protocol !== 'https:') {
      return { status: 'error', error: 'Inspelningens adress måste vara https', httpStatus: 400 }
    }
  } catch {
    return { status: 'error', error: 'Inspelningens adress är ogiltig', httpStatus: 400 }
  }

  const supabase = createAdminClient()
  const key = externalKey(provider.id, parsed.externalId)
  const { data: existing } = await supabase
    .from('calls')
    .select('id')
    .eq('org_id', orgId)
    .eq('external_id', key)
    .maybeSingle()
  if (existing) return { status: 'duplicate', id: existing.id }

  const call = provider.enrich ? await provider.enrich(parsed) : parsed

  const recording = await (provider.fetchRecording
    ? provider.fetchRecording(call.recordingUrl)
    : fetch(call.recordingUrl))
  if (!recording.ok) {
    return { status: 'error', error: `Inspelningen kunde inte hämtas (${recording.status})`, httpStatus: 502 }
  }
  const size = Number(recording.headers.get('content-length') ?? 0)
  if (size > MAX_RECORDING_BYTES) {
    return { status: 'error', error: 'Inspelningen är för stor', httpStatus: 413 }
  }
  const type = (recording.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  const extension = extensionFor(type, call.recordingUrl)
  const audio = await recording.arrayBuffer()
  if (audio.byteLength > MAX_RECORDING_BYTES) {
    return { status: 'error', error: 'Inspelningen är för stor', httpStatus: 413 }
  }
  if (audio.byteLength === 0) {
    return { status: 'error', error: 'Inspelningen är tom', httpStatus: 502 }
  }

  const id = crypto.randomUUID()
  const storagePath = `${orgId}/${id}.${extension}`
  const { error: uploadError } = await supabase.storage
    .from(RECORDINGS_BUCKET)
    .upload(storagePath, audio, { contentType: EXTENSIONS[type] ? type : 'audio/mpeg' })
  if (uploadError) {
    return { status: 'error', error: `Kunde inte spara inspelningen: ${uploadError.message}`, httpStatus: 500 }
  }

  const agent = agentFor(call)
  const phone = customerPhone(call)
  const { error: insertError } = await supabase.from('calls').insert({
    id,
    org_id: orgId,
    ...(call.startedAt && { created_at: call.startedAt }),
    file_name: `Samtal ${phone ?? call.externalId}`.slice(0, 200),
    storage_path: storagePath,
    source: 'telephony',
    external_id: key,
    seller_name: call.agentName ?? agent?.name ?? null,
    seller_email: (call.agentEmail ?? agent?.email)?.toLowerCase() ?? null,
    customer_phone: phone,
    ...(call.durationSeconds !== null && { duration_seconds: call.durationSeconds }),
  })
  if (insertError) {
    await supabase.storage.from(RECORDINGS_BUCKET).remove([storagePath])
    // Unikt index på (org_id, external_id): ett parallellt anrop hann före.
    if (insertError.code === '23505') {
      const { data: winner } = await supabase.from('calls').select('id').eq('org_id', orgId).eq('external_id', key).maybeSingle()
      if (winner) return { status: 'duplicate', id: winner.id }
    }
    return { status: 'error', error: `Kunde inte spara samtalet: ${insertError.message}`, httpStatus: 500 }
  }

  after(async () => {
    try {
      await processCall(id, orgId)
    } catch (err) {
      console.error(`Bearbetning av samtal ${id} misslyckades:`, err)
    }
  })

  return { status: 'created', id }
}
