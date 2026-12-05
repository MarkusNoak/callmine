import Link from 'next/link'
import { connection } from 'next/server'
import { AutoRefresh } from '@/components/auto-refresh'
import { LeadTable } from '@/components/calls/lead-table'
import { LiveDemo } from '@/components/live-demo'
import { Radar } from '@/components/overview/radar'
import { EmptyState } from '@/components/ui/empty-state'
import { NotConfigured } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'
import { GapList } from '@/components/automations/gap-list'
import { detectGaps } from '@/lib/automations/gaps'
import { isDemo, isOpen, isReady, listAgentRuns, listCalls, revenueSummary } from '@/lib/data'
import { formatClock, formatMoney } from '@/lib/utils'

export default async function Overview() {
  // Översikten ska alltid läsas vid anropet, aldrig förrenderas vid bygget.
  await connection()
  if (!isReady()) return <NotConfigured />

  const [calls, runs] = await Promise.all([listCalls(), listAgentRuns({ limit: 200 })])
  const gaps = detectGaps(calls, runs)
  const sum = revenueSummary(calls)
  const demo = isDemo()
  const processing = calls.filter((c) => c.status === 'uploaded' || c.status === 'transcribing' || c.status === 'analyzing')
  const open = calls.filter((c) => isOpen(c) && c.lead_status === 'new').sort((a, b) => (b.score ?? 0) - (a.score ?? 0))

  // En ny organisation utan samtal får en lugn start i stället för tomma kort.
  if (calls.length === 0) {
    return (
      <div className="page-stack">
        <AutoRefresh active seconds={8} />
        <h1 className="sr-only">Översikt</h1>
        <EmptyState title="Här hamnar affärerna som redan finns i era samtal" firstRun>
          <p>
            Koppla telefonin så analyseras varje avslutat samtal automatiskt. Callmine hittar köpsignaler, missade avslut och kunder
            som funderar på att lämna, och lägger dem i ringlistan med det mest lovande överst. Har ni inspelningar redan kan ni
            ladda upp en fil och se resultatet på någon minut.
          </p>
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="page-stack">
      {demo ? <LiveDemo /> : <AutoRefresh active seconds={8} />}
      <h1 className="sr-only">Översikt</h1>

      {/* En siffra och en mening. Resten av talen finns under Resultat. */}
      <section className="card card-glow overflow-hidden">
        <div className="grid gap-10 px-6 pt-7 pb-8 sm:px-10 sm:pt-9 lg:grid-cols-[1fr_300px] lg:items-center">
          <div>
            <div className="flex items-center gap-4 text-[13.5px]">
              <p className="text-muted">Hittat i samtal i dag</p>
              <button type="button" data-morning-open className="btn btn-sm btn-ghost ml-auto">
                Dagens brief
              </button>
            </div>
            <div className="relative inline-block">
              <Rolling
                text={formatMoney(sum.foundToday)}
                live="found"
                value={sum.foundToday}
                format="money"
                className="num-hero glow-text mt-6"
              />
              <span data-live-float className="pointer-events-none absolute top-8 left-full ml-5 hidden sm:block" aria-hidden />
            </div>
            <p className="mt-5 text-[13.5px] text-muted">
              {open.length > 0 ? (
                <>
                  <span className="text-ink">{open.length} {open.length === 1 ? 'kund' : 'kunder'} att ringa</span>
                  {sum.latest && <> · senast +{formatMoney(sum.latest.value)} kl {formatClock(sum.latest.at)}</>}
                </>
              ) : (
                'Inga leads idag än. Nya samtal med missade affärer hamnar här.'
              )}
              {processing.length > 0 && <> · {processing.length} samtal analyseras</>}
            </p>
          </div>
          <Radar leads={open} />
        </div>
      </section>

      {/* Det enda att göra något åt just nu: det som håller på att glida iväg. */}
      {gaps.length > 0 && (
        <section className="card overflow-hidden p-0">
          <div className="card-head items-end pt-6 pb-4">
            <div>
              <p className="micro">Att göra i dag</p>
              <h2 className="h-section mt-2">
                {gaps.length > 3 ? 'Tre saker först' : gaps.length === 1 ? 'En sak' : `${gaps.length} saker`}, innan affärerna glider iväg
              </h2>
            </div>
            {gaps.length > 3 && (
              <Link href="/automationer" className="text-xs text-muted hover:text-ink">
                Alla {gaps.length}
              </Link>
            )}
          </div>
          <GapList gaps={gaps} limit={3} />
        </section>
      )}

      <section className="card overflow-hidden">
        <div className="card-head">
          <h2 className="micro">Ring härnäst</h2>
          <Link href="/ringlista" className="text-xs text-muted hover:text-ink">
            Hela ringlistan
          </Link>
        </div>
        {open.length ? (
          <LeadTable calls={open.slice(0, 5)} />
        ) : (
          <EmptyState inline title="Inga öppna leads just nu">
            Nya samtal med missade affärer hamnar här, med det mest lovande överst.
          </EmptyState>
        )}
      </section>

      {processing.length > 0 && (
        <p className="meta px-1">
          Analyseras nu: {processing.map((c) => c.file_name).join(', ')}
        </p>
      )}
    </div>
  )
}
