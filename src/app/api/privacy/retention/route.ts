import { NextResponse } from 'next/server'
import { z } from 'zod'
import { isDemo } from '@/lib/data'
import { updateRetention } from '@/lib/privacy'
import { AUDIO_RETENTION_OPTIONS, TRANSCRIPT_RETENTION_OPTIONS } from '@/lib/privacy-options'
import { getTenantOrNull, unauthorized } from '@/lib/tenant'

const oneOf = (options: readonly (number | null)[]) =>
  z.number().int().nullable().refine((v) => options.includes(v), 'Ogiltigt val')

const Body = z.object({
  audioDays: oneOf(AUDIO_RETENTION_OPTIONS),
  transcriptDays: oneOf(TRANSCRIPT_RETENTION_OPTIONS),
})

/** Ändrar organisationens gallringstider. Bara administratörer. */
export async function PATCH(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: z.prettifyError(parsed.error) }, { status: 400 })
  }

  // Exempelläget har ingen databas: valet visas men sparas inte.
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })

  const tenant = await getTenantOrNull()
  if (!tenant) return unauthorized()
  const result = await updateRetention(tenant, parsed.data.audioDays, parsed.data.transcriptDays)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
  return NextResponse.json({ ok: true })
}
