import { NextResponse } from 'next/server'
import { runDaily } from '@/lib/agents/scheduled'

export const maxDuration = 300

/** Schemalagda agenter. Anropas av Vercel Cron med CRON_SECRET. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Saknar behörighet' }, { status: 401 })
  }
  return NextResponse.json(await runDaily())
}
