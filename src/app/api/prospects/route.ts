import { NextResponse } from 'next/server'
import { isDemo, listCalls } from '@/lib/data'
import { idealProfile } from '@/lib/prospect/engine'
import { writeOpener } from '@/lib/prospect/opener'
import { apiScope, unauthorized } from '@/lib/tenant'

/** Lägger till ett bolag för hand. Callmine skriver det första mejlet. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { company?: string; note?: string; industry?: string }
  const company = body.company?.trim()
  if (!company) return NextResponse.json({ error: 'Ange ett bolag' }, { status: 400 })
  const profile = idealProfile(await listCalls())
  const opener = await writeOpener({ company, note: body.note ?? '', industry: body.industry?.trim() || null }, profile)
  const prospect = {
    id: `man-${Date.now().toString(36)}`,
    company,
    source: 'manual',
    why: body.note?.trim() || 'Inlagt för hand.',
    industry: body.industry?.trim() || null,
    fit: 50,
    opener,
    status: 'new',
  }
  if (!isDemo()) {
    const scope = await apiScope()
    if (!scope) return unauthorized()
    const { error } = await scope.db.from('prospects').insert({ ...prospect, org_id: scope.orgId })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true, prospect })
}
