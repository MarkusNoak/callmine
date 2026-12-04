import { connection } from 'next/server'
import { AutomationCard } from '@/components/automations/automation-card'
import { GapList } from '@/components/automations/gap-list'
import { Rolling } from '@/components/ui/rolling'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { detectGaps } from '@/lib/automations/gaps'
import { isDemo, isReady, listAgentRuns, listAutomationRuns, listAutomations, listCalls } from '@/lib/data'
import { formatMoney } from '@/lib/utils'

const time = (iso: string) =>
  new Date(iso).toLocaleString('sv-SE', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' })

export default async function Automations() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const [calls, runs, autos, log] = await Promise.all([
    listCalls(),
    listAgentRuns({ limit: 200 }),
    listAutomations(),
    listAutomationRuns(30),
  ])
  const gaps = detectGaps(calls, runs)
  const atRisk = gaps.reduce((s, g) => s + (g.value ?? 0), 0)
  const active = autos.filter((a) => a.enabled).length
  const names = Object.fromEntries(autos.map((a) => [a.id, a.name]))

  return (
    <div>
      <PageHead
        eyebrow="Automationer"
        title="Säljarens skyddsnät"
        lede="Callmine håller koll på allt kunden bett om och allt säljaren lovat. Missas något täpps luckan till automatiskt, eller med ett klick."
      />

      <section className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <div className="card card-glow relative overflow-hidden p-7">
          <span className="pointer-events-none absolute -top-32 -left-24 size-80 rounded-full bg-[#f0a07a]/12 blur-3xl" aria-hidden />
          <p className="micro relative">Värde som riskerar att tappas just nu</p>
          <Rolling text={formatMoney(atRisk)} className="display glow-text relative mt-4 text-[52px] sm:text-[72px]" />
          <p className="relative mt-3 text-[14px] text-muted">
            {gaps.length} {gaps.length === 1 ? 'lucka' : 'luckor'} hittade · {active} av {autos.length} automationer bevakar
          </p>
        </div>
        <div className="card relative overflow-hidden p-7">
          <p className="micro">Så fungerar det</p>
          <ol className="mt-4 grid gap-3 text-[14px]">
            {[
              ['Lyssnar', 'Varje samtal och mejl läses: löften, frågor, signaler.'],
              ['Jämför', 'Det som sades ställs mot det som faktiskt gjordes.'],
              ['Agerar', 'Saknas något startar en automation: påminnelse, utkast eller eskalering.'],
            ].map(([k, v], i) => (
              <li key={k} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/[0.06] font-mono text-[11px] text-gold-soft">
                  {i + 1}
                </span>
                <span>
                  <span className="text-ink">{k}.</span> <span className="text-muted">{v}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="card mt-8 overflow-hidden p-0">
        <div className="flex items-end justify-between gap-4 px-6 pt-6 pb-4">
          <div>
            <p className="micro">Luckor att täppa till</p>
            <h2 className="display mt-2 text-[26px]">Det här håller på att glida iväg</h2>
          </div>
          <p className="hidden text-[13px] text-muted sm:block">Störst värde först</p>
        </div>
        <GapList gaps={gaps} />
      </section>

      <section className="mt-12">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="micro">Recept</p>
            <h2 className="display mt-2 text-[28px]">När, om, gör</h2>
          </div>
          <p className="hidden max-w-[360px] text-right text-[13px] text-muted sm:block">
            Varje automation är en regel i tre steg. Slå på de som passar ert sätt att sälja.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {autos.map((a) => (
            <AutomationCard key={a.id} auto={a} runs={log.filter((r) => r.automation_id === a.id).length} locked={isDemo()} />
          ))}
        </div>
      </section>

      <section className="card mt-12 overflow-hidden p-0">
        <div className="px-6 pt-6 pb-4">
          <p className="micro">Logg</p>
          <h2 className="display mt-2 text-[26px]">Vad automationerna gjort</h2>
        </div>
        <ul>
          {log.length === 0 && <li className="border-t border-line px-6 py-6 text-[14px] text-muted">Inget ännu.</li>}
          {log.map((r) => (
            <li key={r.id} className="grid gap-1 border-t border-line px-6 py-3.5 text-[13.5px] sm:grid-cols-[110px_200px_1fr] sm:gap-4">
              <span className="font-mono text-[12px] text-faint">{time(r.created_at)}</span>
              <span className="text-ink/90">{names[r.automation_id] ?? r.automation_id}</span>
              <span className="text-muted">{r.summary}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
