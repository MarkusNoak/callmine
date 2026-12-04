import { connection } from 'next/server'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { isReady, listAgentRuns, listAutomationRuns, listCalls } from '@/lib/data'
import { reportHtml, weeklyReport } from '@/lib/report/weekly'

export default async function Report() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const [calls, runs, autoRuns] = await Promise.all([listCalls(), listAgentRuns({ limit: 1000 }), listAutomationRuns(500)])
  const html = reportHtml(weeklyReport(calls, runs, autoRuns), process.env.APP_URL ?? 'https://callmine.se')
  return (
    <div>
      <PageHead
        eyebrow="Veckorapport"
        title="Måndagens mejl till VD"
        lede="Vunnet, hittat och räddat, och vem i teamet som växer mest. Skickas automatiskt varje måndag morgon."
      />
      <div className="card card-glow relative overflow-hidden p-3 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-3 px-2 text-[12.5px] text-muted">
          <span className="font-mono text-[11px] tracking-[0.1em] text-faint uppercase">Från</span> Callmine
          <span className="font-mono text-[11px] tracking-[0.1em] text-faint uppercase">Ämne</span> Veckans affärer
          <span className="ml-auto font-mono text-[11px] text-faint">Måndag 07:47</span>
        </div>
        <div className="overflow-hidden rounded-2xl" dangerouslySetInnerHTML={{ __html: html.replace(/^[\s\S]*?<body[^>]*>|<\/body>[\s\S]*$/g, '') }} />
      </div>
    </div>
  )
}
