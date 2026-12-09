import { NextResponse } from 'next/server'
import { isDemo } from '@/lib/data'
import { runRetention } from '@/lib/privacy'
import { isSupabaseConfigured } from '@/lib/supabase/admin'

export const maxDuration = 300

/**
 * Gallringen, en gång per natt: raderar ljud och tömmer transkript som passerat
 * organisationernas gränser (se supabase/migrations/0010_retention.sql).
 * Anropas av Vercel Cron med "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Saknar behörighet' }, { status: 401 })
  }
  // Exempelläget har ingen databas: inget att gallra.
  if (isDemo() || !isSupabaseConfigured()) return NextResponse.json({ ok: true, skipped: true })
  try {
    return NextResponse.json({ ok: true, ...(await runRetention()) })
  } catch (err) {
    console.error('Gallringen misslyckades:', err)
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Okänt fel' }, { status: 500 })
  }
}
