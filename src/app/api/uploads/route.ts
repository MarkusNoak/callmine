import { NextResponse } from 'next/server'
import { auditExists } from '@/lib/audit/data'
import { createAdminClient, RECORDINGS_BUCKET } from '@/lib/supabase/admin'
import { apiScope, unauthorized } from '@/lib/tenant'

const ALLOWED_EXTENSIONS = ['mp3', 'wav', 'm4a', 'mp4', 'ogg', 'webm', 'flac', 'aac']

/**
 * Skapar en samtalsrad och en signerad URL som webbläsaren laddar upp till.
 * Med auditId knyts samtalet till en samtalsrevision i samma organisation.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    fileName?: unknown
    auditId?: unknown
  } | null
  const fileName = typeof body?.fileName === 'string' ? body.fileName.trim() : ''
  const extension = fileName.split('.').pop()?.toLowerCase() ?? ''

  if (!fileName || !ALLOWED_EXTENSIONS.includes(extension)) {
    return NextResponse.json(
      { error: `Filtypen stöds inte. Tillåtna: ${ALLOWED_EXTENSIONS.join(', ')}` },
      { status: 400 },
    )
  }

  const scope = await apiScope()
  if (!scope) return unauthorized()
  const auditId = typeof body?.auditId === 'string' ? body.auditId : null
  if (auditId && !(await auditExists(auditId, scope))) {
    return NextResponse.json({ error: 'Revisionen hittades inte.' }, { status: 404 })
  }
  const id = crypto.randomUUID()
  // Inspelningarna ligger under organisationens mapp.
  const storagePath = `${scope.orgId}/${id}.${extension}`

  const { data: signed, error: signError } = await createAdminClient().storage
    .from(RECORDINGS_BUCKET)
    .createSignedUploadUrl(storagePath)
  if (signError || !signed) {
    return NextResponse.json(
      { error: `Kunde inte förbereda uppladdning: ${signError?.message ?? ''}` },
      { status: 500 },
    )
  }

  const { error: insertError } = await scope.db.from('calls').insert({
    id,
    org_id: scope.orgId,
    file_name: fileName.slice(0, 200),
    storage_path: storagePath,
    ...(auditId ? { audit_id: auditId } : {}),
  })
  if (insertError) {
    return NextResponse.json(
      { error: `Kunde inte spara samtalet: ${insertError.message}` },
      { status: 500 },
    )
  }

  return NextResponse.json({ id, path: storagePath, token: signed.token })
}
