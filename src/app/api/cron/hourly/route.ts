import { NextResponse } from 'next/server'
import { sweepGaps } from '@/lib/automations/engine'

export const maxDuration = 300

/** Letar luckor varje timme och låter automationerna täppa till dem. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Saknar behörighet' }, { status: 401 })
  }
  return NextResponse.json(await sweepGaps())
}
