import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminClient, isSupabaseConfigured } from '@/lib/supabase/admin'

const Body = z.object({
  name: z.string().trim().min(1).max(120),
  company: z.string().trim().min(1).max(160),
  email: z.email().max(200),
  sellers: z.coerce.number().int().min(0).max(100000).optional().catch(undefined),
  stack: z.string().trim().max(300).optional(),
  kind: z.enum(['demo', 'revision']).optional().catch(undefined),
  recording: z.enum(['ja', 'nej', 'vet-inte']).optional().catch(undefined),
  website: z.string().optional(),
})

/**
 * En demoförfrågan från sajten. Sparas om databasen finns och larmar i Slack
 * eller via mejl, så att ingen förfrågan blir liggande.
 */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Fyll i namn, företag och mejl' }, { status: 400 })
  const d = parsed.data
  // Robotfällan: fältet är dolt för människor. Svara som vanligt men gör ingenting.
  if (d.website) return NextResponse.json({ ok: true })

  const revision = d.kind === 'revision'
  const RECORDING = { ja: 'spelar in samtalen', nej: 'spelar inte in samtalen', 'vet-inte': 'vet inte om samtalen spelas in' }
  const what = revision ? 'Förfrågan om samtalsrevision' : 'Ny demoförfrågan'
  const extra = [d.recording && RECORDING[d.recording], d.stack && `har: ${d.stack}`].filter(Boolean).join(', ')
  // Tabellen har en fritextkolumn; där står också vad förfrågan gäller.
  const stack = [revision && 'Samtalsrevision', extra].filter(Boolean).join(' · ') || null
  const text = `${what}: ${d.name}, ${d.company} (${d.email})${d.sellers ? `, ${d.sellers} säljare` : ''}${extra ? `. ${extra[0].toUpperCase()}${extra.slice(1)}` : ''}`
  const jobs: Promise<unknown>[] = []
  if (isSupabaseConfigured()) {
    jobs.push(
      Promise.resolve(
        createAdminClient()
          .from('demo_requests')
          .insert({ name: d.name, company: d.company, email: d.email, sellers: d.sellers ?? null, stack }),
      ),
    )
  }
  const hook = process.env.SALES_SLACK_WEBHOOK_URL || process.env.SLACK_WEBHOOK_URL
  if (hook) jobs.push(fetch(hook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) }))
  if (process.env.RESEND_API_KEY && process.env.REPORT_TO) {
    jobs.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: process.env.REPORT_FROM || 'Callmine <onboarding@resend.dev>',
          to: process.env.REPORT_TO,
          reply_to: d.email,
          subject: `${revision ? 'Samtalsrevision' : 'Demoförfrågan'}: ${d.company}`,
          text,
        }),
      }),
    )
  }
  if (!jobs.length) console.info(text)
  await Promise.allSettled(jobs)
  return NextResponse.json({ ok: true })
}
