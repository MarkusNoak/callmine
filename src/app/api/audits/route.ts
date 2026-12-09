import { NextResponse } from 'next/server'
import { z } from 'zod'
import { DEMO_AUDIT_ID } from '@/lib/audit/demo'
import { isDemo } from '@/lib/data'
import { apiScope, unauthorized } from '@/lib/tenant'

const Body = z.object({ name: z.string().trim().min(1, 'Ge revisionen ett namn.').max(160, 'Namnet är för långt.') })

/** Skapar en samtalsrevision. Samtalen knyts till den när de laddas upp. */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Ogiltigt namn.' }, { status: 400 })
  }
  // Exempelläget skriver inget: uppladdningen simuleras och landar i exempelrevisionen.
  if (isDemo()) return NextResponse.json({ id: DEMO_AUDIT_ID, demo: true })
  const scope = await apiScope()
  if (!scope) return unauthorized()
  const { data, error } = await scope.db
    .from('audits')
    .insert({ org_id: scope.orgId, name: parsed.data.name, status: 'collecting' })
    .select('id')
    .single()
  if (error || !data) {
    return NextResponse.json({ error: `Kunde inte skapa revisionen: ${error?.message ?? ''}` }, { status: 500 })
  }
  return NextResponse.json({ id: data.id as string })
}
