import { NextResponse } from 'next/server'
import { isDemo } from '@/lib/data'
import type { Prospect } from '@/lib/prospect/engine'
import { apiScope, unauthorized } from '@/lib/tenant'

/**
 * Ändrar läget för ett prospekt. Tips ur samtalen sparas först här, när någon
 * gör något med dem. "Avregistrera" sparar att bolaget inte vill bli kontaktat.
 */
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const body = (await request.json().catch(() => ({}))) as Partial<Prospect> & { optOut?: boolean }
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })
  const scope = await apiScope()
  if (!scope) return unauthorized()
  const { db: supabase, orgId } = scope
  const row = {
    org_id: orgId,
    id,
    company: body.company,
    source: body.source,
    relation: body.relation ?? null,
    why: body.why ?? '',
    quote: body.quote ?? null,
    from_call_id: body.fromCallId ?? null,
    seller: body.seller ?? null,
    industry: body.industry ?? null,
    fit: body.fit ?? 50,
    opener: body.opener ?? '',
    status: body.status ?? 'new',
    opted_out: !!body.optOut,
  }
  const { data: existing } = await supabase.from('prospects').select('id').eq('org_id', orgId).eq('id', id).maybeSingle()
  const { error } = existing
    ? await supabase
        .from('prospects')
        .update({ status: row.status, opener: row.opener || undefined, opted_out: row.opted_out })
        .eq('org_id', orgId)
        .eq('id', id)
    : await supabase.from('prospects').insert(row)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
