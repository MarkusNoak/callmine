import { listAgentRuns, listAutomationRuns, listCalls } from '@/lib/data'
import { sendMail } from '@/lib/mail'
import { reportHtml, reportText, weeklyReport } from '@/lib/report/weekly'
import { listOrgIds, orgScope, ownsEnvIntegrations, type Scope } from '@/lib/tenant'

/**
 * Måndagens rapport till VD, en per organisation.
 *
 * PRIMARY_ORG_ID får den som förut: mejl via Resend till REPORT_TO om
 * RESEND_API_KEY och REPORT_TO finns, annars ett kort meddelande i chefens
 * Slack-kanal. Övriga organisationer får rapporten mejlad till sina
 * administratörer om RESEND_API_KEY finns.
 */
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 })
  }
  const link = process.env.APP_URL ?? new URL(req.url).origin
  const results: Record<string, unknown> = {}
  for (const orgId of await listOrgIds()) {
    try {
      results[orgId] = await sendReport(orgScope(orgId), link)
    } catch (err) {
      results[orgId] = { sent: 'failed', error: err instanceof Error ? err.message : 'Okänt fel' }
    }
  }
  return Response.json(results)
}

async function sendReport(scope: Scope, link: string) {
  const [calls, runs, autoRuns] = await Promise.all([
    listCalls(scope),
    listAgentRuns({ limit: 1000 }, scope),
    listAutomationRuns(500, scope),
  ])
  const report = weeklyReport(calls, runs, autoRuns)
  const subject = `Callmine: ${report.wonCount} affärer vunna i veckan`

  if (!ownsEnvIntegrations(scope.orgId)) {
    const { data } = await scope.db.from('memberships').select('email').eq('org_id', scope.orgId).eq('role', 'admin')
    const to = (data ?? []).map((m) => m.email as string | null).filter((e): e is string => Boolean(e))
    if (!to.length || !process.env.RESEND_API_KEY) return { sent: 'none', reason: 'Inga administratörer med mejl, eller RESEND_API_KEY saknas.' }
    const ok = await sendMail({ to, subject, text: reportText(report, link), html: reportHtml(report, link) })
    return { sent: ok ? 'email' : 'failed' }
  }

  const to = process.env.REPORT_TO
  if (process.env.RESEND_API_KEY && to) {
    const ok = await sendMail({
      from: process.env.REPORT_FROM ?? 'Callmine <rapport@callmine.se>',
      to: to.split(',').map((s) => s.trim()),
      subject,
      text: reportText(report, link),
      html: reportHtml(report, link),
    })
    return { sent: ok ? 'email' : 'failed' }
  }
  const hook = process.env.SLACK_MANAGER_WEBHOOK_URL ?? process.env.SLACK_WEBHOOK_URL
  if (hook) {
    const res = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: reportText(report, link) }) })
    return { sent: res.ok ? 'slack' : 'failed' }
  }
  return { sent: 'none', reason: 'Varken RESEND_API_KEY och REPORT_TO eller en Slack-webhook är satt.' }
}
