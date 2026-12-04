import { listAgentRuns, listAutomationRuns, listCalls } from '@/lib/data'
import { reportHtml, reportText, weeklyReport } from '@/lib/report/weekly'

/**
 * Måndagens rapport till VD. Skickas som mejl via Resend om RESEND_API_KEY och
 * REPORT_TO finns, annars som ett kort meddelande i chefens Slack-kanal.
 */
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 })
  }
  const [calls, runs, autoRuns] = await Promise.all([listCalls(), listAgentRuns({ limit: 1000 }), listAutomationRuns(500)])
  const report = weeklyReport(calls, runs, autoRuns)
  const link = process.env.APP_URL ?? new URL(req.url).origin

  const key = process.env.RESEND_API_KEY
  const to = process.env.REPORT_TO
  if (key && to) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.REPORT_FROM ?? 'Callmine <rapport@callmine.se>',
        to: to.split(',').map((s) => s.trim()),
        subject: `Callmine: ${report.wonCount} affärer vunna i veckan`,
        html: reportHtml(report, link),
      }),
    })
    return Response.json({ sent: res.ok ? 'email' : 'failed' }, { status: res.ok ? 200 : 502 })
  }
  const hook = process.env.SLACK_MANAGER_WEBHOOK_URL ?? process.env.SLACK_WEBHOOK_URL
  if (hook) {
    const res = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: reportText(report, link) }) })
    return Response.json({ sent: res.ok ? 'slack' : 'failed' })
  }
  return Response.json({ sent: 'none', reason: 'Varken RESEND_API_KEY och REPORT_TO eller en Slack-webhook är satt.' })
}
