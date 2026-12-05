import { NextResponse } from 'next/server'
import { isDemo } from '@/lib/data'
import { apiScope, ownsEnvIntegrations, unauthorized } from '@/lib/tenant'

/** Skickar en möjlighet till teamets Slack-kanal via den kopplade webhooken. */
export async function POST(request: Request) {
  const { text } = (await request.json().catch(() => ({}))) as { text?: string }
  if (!text?.trim()) return NextResponse.json({ error: 'Meddelandet är tomt.' }, { status: 400 })
  if (isDemo()) return NextResponse.json({ ok: true, demo: true })
  const scope = await apiScope()
  if (!scope) return unauthorized()
  // Slack-webhooken i miljön tillhör bara PRIMARY_ORG_ID.
  const webhook = ownsEnvIntegrations(scope.orgId) ? process.env.SLACK_WEBHOOK_URL : undefined
  if (!webhook) return NextResponse.json({ error: 'Slack är inte kopplat.' }, { status: 409 })
  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 3000) }),
  })
  if (!res.ok) return NextResponse.json({ error: `Slack svarade ${res.status}` }, { status: 502 })
  return NextResponse.json({ ok: true })
}
