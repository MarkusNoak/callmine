import Link from 'next/link'
import { connection } from 'next/server'
import { ActivityFeed } from '@/components/agents/activity-feed'
import { AutoRefresh } from '@/components/auto-refresh'
import { customerOf, LeadTable } from '@/components/calls/lead-table'
import { LiveDemo } from '@/components/live-demo'
import { Gauge } from '@/components/overview/gauge'
import { Score } from '@/components/ui/score'
import { FlowLine } from '@/components/overview/flow-line'
import { Radar } from '@/components/overview/radar'
import { Ticker } from '@/components/overview/ticker'
import { OpportunityRoute } from '@/components/overview/opportunity-route'
import { Avatar } from '@/components/ui/mark'
import { NotConfigured } from '@/components/ui/page-head'
import { Rolling } from '@/components/ui/rolling'
import { GapList } from '@/components/automations/gap-list'
import { ForecastLine } from '@/components/insights/forecast'
import { detectGaps } from '@/lib/automations/gaps'
import { forecastMonth } from '@/lib/insights/forecast'
import { isDemo, isOpen, isReady, listAgentRuns, listCalls, revenueSummary } from '@/lib/data'
import { formatClock, formatMoney, SIGNAL_COLORS } from '@/lib/utils'

export default async function Overview() {
  // Översikten ska alltid läsas vid anropet, aldrig förrenderas vid bygget.
  await connection()
  if (!isReady()) return <NotConfigured />

  const [calls, runs] = await Promise.all([listCalls(), listAgentRuns({ limit: 200 })])
  const gaps = detectGaps(calls, runs)
  const sum = revenueSummary(calls)
  const demo = isDemo()
  const processing = calls.filter((c) => c.status === 'uploaded' || c.status === 'transcribing' || c.status === 'analyzing')
  const analyzed = calls.filter((c) => c.status === 'done')
  const leads = analyzed.filter((c) => c.is_lead)
  const open = calls.filter((c) => isOpen(c) && c.lead_status === 'new').sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const pipeline = calls.filter(isOpen).reduce((s, c) => s + (c.deal_value ?? 0), 0)
  const newest = [...open].sort((a, b) => b.created_at.localeCompare(a.created_at))[0]

  // Öppna leads per säljare, störst värde först.
  const sellers = [...new Set(calls.filter(isOpen).map((c) => c.seller_name ?? 'Ingen säljare'))]
    .map((name) => {
      const mine = calls.filter((c) => isOpen(c) && (c.seller_name ?? 'Ingen säljare') === name)
      return { name, count: mine.length, value: mine.reduce((s, c) => s + (c.deal_value ?? 0), 0) }
    })
    .sort((a, b) => b.value - a.value)

  return (
    <div className="space-y-6">
      {demo ? <LiveDemo /> : <AutoRefresh active seconds={8} />}
      <h1 className="sr-only">Översikt</h1>

      <section className="card card-glow overflow-hidden">
        <div className="grid gap-10 px-6 pt-7 pb-8 sm:px-10 sm:pt-9 lg:grid-cols-[1fr_300px] lg:items-center">
          <div>
            {/* En signal som lyssnar, klockan som går och vad talet är. */}
            <div className="flex items-center gap-4 text-[13.5px]">
              <span className="listen" role="img" aria-label="Lyssnar live" data-listen>
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
              <time data-clock suppressHydrationWarning className="font-mono text-[12px] tracking-[0.04em] text-ink tabular-nums">
                {formatClock(new Date().toISOString())}
              </time>
              <span className="h-3.5 w-px bg-white/15" aria-hidden />
              <p className="text-muted">Hittat i samtal i dag</p>
              <button type="button" data-morning-open className="ml-auto rounded-full px-3 py-1 text-[12px] text-muted shadow-[inset_0_0_0_1px_rgb(255_255_255/.1)] transition-colors hover:text-ink">
                Dagens brief
              </button>
            </div>
            <div className="relative inline-block">
              <Rolling
                text={formatMoney(sum.foundToday)}
                live="found"
                value={sum.foundToday}
                format="money"
                className="display glow-text mt-6 text-[56px] sm:text-[96px]"
              />
              <span data-live-float className="pointer-events-none absolute top-8 left-full ml-5 hidden sm:block" aria-hidden />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <i className="h-[2px] w-12 rounded-full bg-gold shadow-[0_0_10px_rgb(201_162_58/.7)]" aria-hidden />
              <span className="text-[13px] text-muted">
                {sum.latest ? (
                  <>
                    Senast <span className="text-ink">+{formatMoney(sum.latest.value)}</span> kl {formatClock(sum.latest.at)}
                  </>
                ) : (
                  'Inga leads idag än'
                )}
                {processing.length > 0 && <> · {processing.length} samtal analyseras just nu</>}
              </span>
            </div>
          </div>
          <Radar leads={open} />
        </div>

        <div className="px-6 pt-4 pb-9 sm:px-10">
          <FlowLine
            stops={[
              { label: 'Samtal analyserade', value: String(analyzed.length), live: 'analyzed', raw: analyzed.length, format: 'int', note: 'Telefoni och uppladdning' },
              { label: 'Möjligheter', value: String(leads.length), live: 'opps', raw: leads.length, format: 'int', note: 'Leads med affärsvärde' },
              { label: 'Öppen pipeline', value: formatMoney(pipeline), live: 'pipeline', raw: pipeline, format: 'money', note: 'Värdet i öppna leads' },
            ]}
          />
        </div>
        <div className="px-6 sm:px-10">
          <Ticker calls={calls} />
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-3">
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <p className="micro">Fördelat till säljare</p>
            <span className="font-mono text-[10.5px] text-faint">Öppet värde</span>
          </div>
          <ul className="mt-5 space-y-5">
            {sellers.slice(0, 4).map((s, i) => (
              <li key={s.name} data-live-seller>
                <div className="flex items-center gap-3 text-[13.5px]">
                  <Avatar name={s.name} className={`size-7 text-[10.5px] ${i === 0 ? 'bg-gold-soft text-paper' : ''}`} />
                  <span className="flex-1 truncate">{s.name}</span>
                  <span data-live-seller-count className="font-mono text-[11px] text-faint">
                    {s.count} leads
                  </span>
                  <Rolling
                    text={formatMoney(s.value)}
                    value={s.value}
                    format="money"
                    hook="live-seller-value"
                    delay={0.3 + i * 0.1}
                    className="text-[14px]"
                  />
                </div>
                <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <i
                    data-live-seller-bar
                    className="block h-full rounded-full bg-gradient-to-r from-violet/70 to-gold-soft shadow-[0_0_12px_rgb(233_216_166/.5)] transition-[width] duration-1000"
                    style={{ width: `${(s.value / Math.max(...sellers.map((x) => x.value), 1)) * 100}%` }}
                  />
                </div>
              </li>
            ))}
            {sellers.length === 0 && <li className="text-sm text-muted">Inga öppna leads.</li>}
          </ul>
        </section>

        <section className="card flex flex-col p-6">
          <div className="flex items-center justify-between">
            <p className="micro">Att ringa</p>
            <span className="font-mono text-[10.5px] text-faint">Bäst först</span>
          </div>
          <div className="mt-4 flex items-end justify-between gap-4">
            <Rolling text={String(sum.toCall)} live="toCall" value={sum.toCall} format="int" delay={0.3} className="display glow-text text-[56px]" />
            {/* Kön som staplar: höjden är poängen, färgen är signalen. */}
            <div className="flex h-14 items-end gap-1.5" aria-hidden>
              {open.slice(0, 8).map((c, i) => (
                <i
                  key={c.id}
                  className="rise block w-2.5 rounded-full"
                  style={
                    {
                      height: `${Math.max(18, c.score ?? 0)}%`,
                      background: SIGNAL_COLORS[c.analysis?.signals[0]?.type ?? ''] ?? 'var(--color-faint)',
                      boxShadow: i === 0 ? '0 0 14px currentColor' : undefined,
                      opacity: i === 0 ? 1 : 0.55,
                      '--delay': `${0.3 + i * 0.06}s`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </div>
          {open[0] && (
            <Link
              href={`/calls/${open[0].id}`}
              className="mt-auto flex items-center gap-3 rounded-2xl bg-white/[0.04] px-3 py-2.5 shadow-[var(--shadow-chip)] transition-colors hover:bg-white/[0.08]"
              style={{ marginTop: 20 }}
            >
              <span className="font-mono text-[10px] tracking-[0.12em] text-faint uppercase">Nästa</span>
              <span className="flex-1 truncate text-[13.5px]">{customerOf(open[0])}</span>
              <Score value={open[0].score} />
            </Link>
          )}
        </section>

        <section className="card p-6">
          <div className="flex items-center justify-between">
            <p className="micro">Vunnet denna månad</p>
            <span className="tag">{sum.wonCount} vunna</span>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4">
            <Rolling text={formatMoney(sum.wonMonth)} value={sum.wonMonth} format="money" delay={0.4} className="display glow-text text-[44px]" />
            <Gauge part={sum.wonMonth} whole={sum.wonMonth + pipeline} />
          </div>
          <div className="mt-5 flex items-center gap-2 rounded-2xl bg-churn/[0.08] px-3 py-2.5 text-[12.5px] shadow-[inset_0_0_0_1px_rgb(251_113_133/.2)]">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-churn/60" />
              <span className="relative size-2 rounded-full bg-churn" />
            </span>
            <span className="text-churn">{formatMoney(sum.atRisk)}</span>
            <span className="text-muted">hos kunder som kan lämna</span>
          </div>
        </section>
      </div>

      <ForecastLine f={forecastMonth(calls)} />

      {gaps.length > 0 && (
        <section className="card mt-5 overflow-hidden p-0">
          <div className="flex items-end justify-between gap-4 px-6 pt-6 pb-4">
            <div>
              <p className="micro">Luckor att täppa till</p>
              <h2 className="display mt-2 text-[24px]">
                {formatMoney(gaps.reduce((s, g) => s + (g.value ?? 0), 0))} håller på att glida iväg
              </h2>
            </div>
            <Link href="/automationer" className="btn btn-ghost">
              Alla luckor
            </Link>
          </div>
          <GapList gaps={gaps} limit={3} />
        </section>
      )}

      {newest?.analysis && (
        <section className="pt-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[15px] text-muted">Senaste möjligheten</p>
              <h2 className="display mt-2 text-[32px] sm:text-[40px]">På väg till rätt säljare</h2>
            </div>
            <Link href={`/calls/${newest.id}`} className="btn btn-ghost">
              Öppna leadet
            </Link>
          </div>
          <OpportunityRoute
            call={newest}
            others={[
              ...sellers
                .filter((s) => s.name !== newest.seller_name)
                .slice(0, 1)
                .map((s) => ({ name: s.name, note: `${s.count} leads`, tags: ['Annan säljare'] })),
              { name: 'Uppföljningsagenten', note: 'Mejlutkast', tags: ['AI-agent'], ai: true },
            ]}
          />
        </section>
      )}

      {processing.length > 0 && (
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <p className="micro">Analyseras nu</p>
            <span className="font-mono text-[10.5px] text-faint">{processing.length} i kö</span>
          </div>
          <ul className="mt-3">
            {processing.map((c) => {
              const step = c.status === 'uploaded' ? 0 : c.status === 'transcribing' ? 1 : 2
              return (
                <li key={c.id} className="scan grid items-center gap-4 rounded-2xl border-t border-line py-3 first:border-t-0 sm:grid-cols-[auto_1fr_auto]">
                  <span className="wave flex h-8 items-center gap-[3px] px-1" aria-hidden>
                    {Array.from({ length: 14 }, (_, i) => (
                      <i key={i} style={{ '--i': i } as React.CSSProperties} />
                    ))}
                  </span>
                  <span className="min-w-0 truncate text-[13.5px]">
                    {c.seller_name ? `${c.seller_name} · ` : ''}
                    {c.file_name}
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.08em] uppercase">
                    {['Tar emot', 'Transkriberar', 'Analyserar', 'Agenter'].map((label, i) => (
                      <span key={label} className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-1 ${
                            i < step ? 'bg-ok-soft text-ok' : i === step ? 'bg-gold-soft/15 text-gold-soft shadow-[inset_0_0_0_1px_rgb(233_216_166/.4)]' : 'text-faint'
                          }`}
                        >
                          {i === step && <i className="mr-1.5 inline-block size-1.5 animate-pulse rounded-full bg-gold-soft align-middle" />}
                          {label}
                        </span>
                        {i < 3 && <span className="run-line relative block h-px w-3 overflow-hidden bg-white/15" />}
                      </span>
                    ))}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-6 pt-4 lg:grid-cols-[7fr_5fr]">
        <section className="card overflow-hidden">
          <div className="flex items-baseline justify-between px-6 pt-5 pb-3">
            <p className="micro">Ringlista</p>
            <Link href="/ringlista" className="text-xs text-muted hover:text-ink">
              Visa alla
            </Link>
          </div>
          {open.length ? (
            <LeadTable calls={open.slice(0, 5)} />
          ) : (
            <p className="border-t border-line px-6 py-6 text-sm text-muted">
              Inga öppna leads. Nya samtal med missade affärer hamnar här, med det mest lovande överst.
            </p>
          )}
        </section>
        <section className="card px-6 pt-5 pb-2">
          <div className="flex items-baseline justify-between pb-1">
            <p className="micro">Agenternas senaste steg</p>
            <Link href="/agenter" className="text-xs text-muted hover:text-ink">
              Alla agenter
            </Link>
          </div>
          <ActivityFeed runs={runs.slice(0, 6)} empty="Agenterna har inte gjort något än." live />
        </section>
      </div>
    </div>
  )
}
