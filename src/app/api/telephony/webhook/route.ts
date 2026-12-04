import { after, NextResponse } from 'next/server'
import { processCall } from '@/lib/pipeline'
import { createAdminClient, RECORDINGS_BUCKET } from '@/lib/supabase/admin'
import {
  isAuthorized,
  MAX_RECORDING_BYTES,
  parseGenericCall,
} from '@/lib/telephony'

// Hämtning, transkribering och analys körs efter svaret, inom samma tidsgräns.
export const maxDuration = 300

const EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'audio/flac': 'flac',
  'audio/aac': 'aac',
}

/**
 * Tar emot ett avslutat samtal från operatören: hämtar inspelningen, sparar
 * den och startar analysen. Skyddas med TELEPHONY_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Obehörig' }, { status: 401 })
  }

  const parsed = parseGenericCall(await request.json().catch(() => null))
  if (typeof parsed === 'string') {
    return NextResponse.json({ error: parsed }, { status: 400 })
  }

  const supabase = createAdminClient()
  const { data: existing } = await supabase
    .from('calls')
    .select('id')
    .eq('external_id', parsed.externalId)
    .maybeSingle()
  if (existing) return NextResponse.json({ id: existing.id, duplicate: true })

  const recording = await fetch(parsed.recordingUrl)
  if (!recording.ok) {
    return NextResponse.json(
      { error: `Inspelningen kunde inte hämtas (${recording.status})` },
      { status: 502 },
    )
  }
  const size = Number(recording.headers.get('content-length') ?? 0)
  if (size > MAX_RECORDING_BYTES) {
    return NextResponse.json({ error: 'Inspelningen är för stor' }, { status: 413 })
  }
  const type = (recording.headers.get('content-type') ?? '').split(';')[0].trim()
  const extension = EXTENSIONS[type] ?? 'mp3'
  const audio = await recording.arrayBuffer()
  if (audio.byteLength > MAX_RECORDING_BYTES) {
    return NextResponse.json({ error: 'Inspelningen är för stor' }, { status: 413 })
  }

  const id = crypto.randomUUID()
  const storagePath = `${id}.${extension}`
  const { error: uploadError } = await supabase.storage
    .from(RECORDINGS_BUCKET)
    .upload(storagePath, audio, { contentType: type || 'audio/mpeg' })
  if (uploadError) {
    return NextResponse.json(
      { error: `Kunde inte spara inspelningen: ${uploadError.message}` },
      { status: 500 },
    )
  }

  const { error: insertError } = await supabase.from('calls').insert({
    id,
    ...(parsed.startedAt && { created_at: parsed.startedAt }),
    file_name: `Samtal ${parsed.customerPhone ?? parsed.externalId}`.slice(0, 200),
    storage_path: storagePath,
    source: 'telephony',
    external_id: parsed.externalId,
    seller_name: parsed.sellerName,
    seller_email: parsed.sellerEmail,
    customer_phone: parsed.customerPhone,
  })
  if (insertError) {
    return NextResponse.json(
      { error: `Kunde inte spara samtalet: ${insertError.message}` },
      { status: 500 },
    )
  }

  after(async () => {
    try {
      await processCall(id)
    } catch (err) {
      console.error(`Bearbetning av samtal ${id} misslyckades:`, err)
    }
  })

  return NextResponse.json({ id }, { status: 202 })
}
