import { NextResponse } from 'next/server'
import { DEFAULT_AUTOMATIONS, type Automation } from '@/lib/automations/types'
import { isDemo } from '@/lib/data'
import { createAdminClient } from '@/lib/supabase/admin'

/** Slår på eller av en automation, eller sparar en ny. */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const body = (await request.json().catch(() => ({}))) as Partial<Automation>
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })
  const supabase = createAdminClient()
  const { data: existing } = await supabase.from('automations').select('*').eq('id', id).maybeSingle()
  const base = existing ?? DEFAULT_AUTOMATIONS.find((a) => a.id === id) ?? null
  if (!base && !body.trigger) return NextResponse.json({ error: 'Okänd automation' }, { status: 404 })
  // Första ändringen sparar hela standarduppsättningen, så att listan blir komplett.
  const { count } = await supabase.from('automations').select('id', { count: 'exact', head: true })
  if (!count) await supabase.from('automations').insert(DEFAULT_AUTOMATIONS)
  const row = { ...base, ...body, id }
  const { error } = await supabase.from('automations').upsert(row)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
