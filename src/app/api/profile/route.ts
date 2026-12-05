import { NextResponse } from 'next/server'
import { isDemo } from '@/lib/data'
import { saveBusinessProfile } from '@/lib/profile/store'
import { ProfileSchema } from '@/lib/profile/types'
import { isSupabaseConfigured } from '@/lib/supabase/admin'
import { apiScope, unauthorized } from '@/lib/tenant'

/** Sparar verksamhetsprofilen. Hela profilen skickas varje gång, så att inget halvsparat blir kvar. */
export async function PUT(request: Request) {
  const parsed = ProfileSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Profilen är inte komplett', issues: parsed.error.issues.slice(0, 5) }, { status: 400 })
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })
  if (!isSupabaseConfigured()) return NextResponse.json({ error: 'Databasen är inte kopplad ännu' }, { status: 503 })
  const scope = await apiScope()
  if (!scope) return unauthorized()
  try {
    await saveBusinessProfile(parsed.data, scope)
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Kunde inte spara' }, { status: 500 })
  }
}
