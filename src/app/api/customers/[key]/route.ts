import { NextResponse } from 'next/server'
import { z } from 'zod'
import { isDemo } from '@/lib/data'
import { deleteCustomer } from '@/lib/privacy'
import { confirms } from '@/lib/privacy-options'
import { getTenantOrNull, unauthorized } from '@/lib/tenant'

const Body = z.object({ confirm: z.string().max(200) })

/**
 * Raderar allt om en kund på begäran: alla samtal med kundnyckeln (se
 * customerKey i lib/customers), deras ljud, transkript, analyser, återkoppling
 * och agenternas körningar. Bara administratörer. Bekräftas med kundens namn
 * eller "RADERA". Loggas i privacy_log utan kundens namn.
 */
export async function DELETE(request: Request, ctx: RouteContext<'/api/customers/[key]'>) {
  const { key } = await ctx.params
  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !parsed.data.confirm.trim()) {
    return NextResponse.json({ error: 'Skriv kundens namn eller RADERA för att bekräfta.' }, { status: 400 })
  }

  // Exempelläget har ingen databas: inget raderas.
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })

  const tenant = await getTenantOrNull()
  if (!tenant) return unauthorized()
  try {
    const result = await deleteCustomer(tenant, key, (name) => confirms(parsed.data.confirm, name))
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status })
    return NextResponse.json(result)
  } catch (err) {
    console.error('Radering av kund misslyckades:', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Okänt fel' }, { status: 500 })
  }
}
