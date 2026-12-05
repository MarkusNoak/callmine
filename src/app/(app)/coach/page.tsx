import Link from 'next/link'
import { connection } from 'next/server'
import { customerOf } from '@/components/calls/lead-table'
import { Patterns } from '@/components/insights/patterns'
import { SellerRadar } from '@/components/insights/seller-radar'
import { Icon } from '@/components/ui/icons'
import { Avatar, Mark } from '@/components/ui/mark'
import { EmptyState } from '@/components/ui/empty-state'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { Score } from '@/components/ui/score'
import { avg, profile } from '@/lib/coach'
import { isReady, listCallMetrics } from '@/lib/data'
import { findPatterns } from '@/lib/insights/patterns'
import { AXES, radar } from '@/lib/insights/radar'
import { listPatternCalls } from '@/lib/insights/transcripts'
import { formatNumber } from '@/lib/utils'

export default async function Coach() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const [all, patternCalls] = await Promise.all([listCallMetrics(), listPatternCalls()])
  const calls = all.filter((c) => c.analysis && c.voice_metrics)
  if (calls.length === 0) {
    return (
      <div className="page-stack">
        <PageHead eyebrow="Coach" title="Det som skiljer de bästa samtalen från resten" />
        <EmptyState title="Coachningen börjar med några samtal" firstRun>
          <p>När de första samtalen är analyserade jämför Callmine dem som blev affär med resten och visar vad teamet kan göra mer av.</p>
        </EmptyState>
      </div>
    )
  }
  const patterns = findPatterns(patternCalls)
  const best = calls.filter((c) => c.lead_status === 'won' || (c.score ?? 0) >= 75)
  const rest = calls.filter((c) => !best.includes(c))
  const b = profile(best)
  const r = profile(rest)

  const insights = [
    {
      label: 'Säljarens taltid',
      best: `${Math.round(b.talk * 100)} %`,
      rest: `${Math.round(r.talk * 100)} %`,
      better: b.talk <= r.talk,
      tip: b.talk <= r.talk ? 'I de bästa samtalen pratar kunden mer. Ställ en fråga till och låt den landa.' : 'I de bästa samtalen leder säljaren mer. Var tydlig med nästa steg.',
    },
    {
      label: 'Avbrott per samtal',
      best: formatNumber(b.interruptions, 1),
      rest: formatNumber(r.interruptions, 1),
      better: b.interruptions <= r.interruptions,
      tip: 'Färre avbrott ger fler köpsignaler. Vänta en sekund extra innan du svarar.',
    },
    {
      label: 'Ord per minut',
      best: Math.round(b.wpm).toString(),
      rest: Math.round(r.wpm).toString(),
      better: true,
      tip: b.wpm < r.wpm ? 'De bästa samtalen går lugnare. Sänk tempot när kunden pratar om pris.' : 'De bästa samtalen har mer energi. Håll tempot uppe i öppningen.',
    },
  ]

  const sellers = [...new Set(calls.map((c) => c.seller_name ?? 'Okänd säljare'))].map((name) => {
    const mine = calls.filter((c) => (c.seller_name ?? 'Okänd säljare') === name)
    const p = profile(mine)
    const missed = mine.flatMap((c) => (c.analysis?.signals ?? []).filter((s) => s.type === 'missed_close'))
    return {
      name,
      calls: mine.length,
      score: Math.round(avg(mine.map((c) => c.score ?? 0))),
      talk: p.talk,
      missed: missed.length,
      tip: mine.find((c) => c.analysis?.coaching_tip)?.analysis?.coaching_tip,
      radar: radar(all.filter((c) => (c.seller_name ?? 'Okänd säljare') === name), patternCalls),
    }
  })
  const teamRadar = radar(all, patternCalls)

  const moments = calls
    .flatMap((c) => (c.analysis?.signals ?? []).filter((s) => s.type === 'missed_close').map((s) => ({ c, s })))
    .slice(0, 4)
  const playbook = [...calls]
    .sort((x, y) => (y.score ?? 0) - (x.score ?? 0))
    .map((c) => ({ c, line: c.analysis?.suggested_opener }))
    .filter((x) => x.line)
    .slice(0, 3)

  return (
    <div className="page-stack">
      <PageHead
        eyebrow="Coach"
        title="Det som skiljer de bästa samtalen från resten"
        lede="Callmine jämför samtalen som blev affär med alla andra och visar vad teamet kan göra mer av. Måtten är indikationer, inte facit."
      />

      <div>
        <section className="grid gap-5 md:grid-cols-3">
          {insights.map((x) => (
            <article key={x.label} className="card card-pad">
              <p className="micro">{x.label}</p>
              <div className="mt-5 flex items-end gap-6">
                <div>
                  <p className="num-md text-ink">{x.best}</p>
                  <p className="stat-label mt-1">Bästa samtalen</p>
                </div>
                <div className="pb-1">
                  <p className="text-[22px] text-muted">{x.rest}</p>
                  <p className="stat-label mt-1">Övriga</p>
                </div>
              </div>
              <p className="mt-5 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">{x.tip}</p>
            </article>
          ))}
        </section>
        <p className="meta mt-3">
          {b.n} samtal som blev affär eller fick minst 75 i poäng, jämfört med {r.n} övriga.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[7fr_5fr] lg:items-start">
        <section className="card overflow-hidden">
          <h2 className="micro card-head">Teamet</h2>
          <ul>
            {sellers.map((s) => (
              <li
                key={s.name}
                className="group relative grid grid-cols-[1fr_auto] items-center gap-4 border-t border-line px-6 py-4 transition-colors hover:bg-white/[0.03] sm:grid-cols-[1fr_90px_90px_auto_16px]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={s.name} className="size-9 text-[11px]" />
                  <div className="min-w-0">
                    <Link href={`/coach/${encodeURIComponent(s.name)}`} className="block truncate text-[14px] after:absolute after:inset-0">
                      {s.name}
                    </Link>
                    <p className="meta truncate">{s.tip ?? `${s.calls} samtal`}</p>
                  </div>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="text-[15px] tabular-nums">{Math.round(s.talk * 100)} %</p>
                  <p className="stat-label">Taltid</p>
                </div>
                <div className="hidden text-right sm:block">
                  <p className="flex items-center justify-end gap-1.5 text-[15px] tabular-nums">
                    {s.missed > 0 && <i className="size-1.5 rounded-full bg-miss" aria-hidden />}
                    {s.missed}
                  </p>
                  <p className="stat-label">Missade avslut</p>
                </div>
                <Score value={s.score} />
                <span className="hidden text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-ink sm:block" aria-hidden>
                  <Icon name="chevron-right" size="sm" />
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="stage card-pad">
          <div className="flex items-center gap-3">
            <Mark className="size-6" />
            <p className="micro">Veckans spelbok</p>
          </div>
          <h2 className="h-section mt-4">Öppningarna som fungerar</h2>
          <ol className="mt-5 space-y-3">
            {playbook.map(({ c, line }, i) => (
              <li key={c.id} className="glass rounded-[var(--radius-md)] p-4">
                <p className="text-[14px] leading-relaxed text-ink">
                  <span className="mr-2 font-mono text-[11px] text-faint">0{i + 1}</span>
                  {line}
                </p>
                <p className="meta mt-2">
                  Från samtalet med {customerOf(c)} · {c.score} %
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {sellers.length > 0 && (
        <section className="section-group">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="micro">Säljarens radar</p>
              <h2 className="h-section mt-2">Sex mått, säljare för säljare</h2>
            </div>
            <p className="stat-label flex items-center gap-4">
              <span className="flex items-center gap-2">
                <i className="sr-key-me" aria-hidden />
                Säljaren
              </span>
              <span className="flex items-center gap-2">
                <i className="sr-key-team" aria-hidden />
                Teamets snitt
              </span>
            </p>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {sellers.map((s, i) => (
              <Link key={s.name} href={`/coach/${encodeURIComponent(s.name)}`} className="card sr-card flex flex-col items-center p-4">
                <SellerRadar axes={s.radar} team={teamRadar} uid={`team-${i}`} name={s.name} />
                <p className="mt-2 w-full truncate text-center text-[13.5px]">{s.name}</p>
                <p className="stat-label">{s.calls} samtal</p>
              </Link>
            ))}
          </div>
          <p className="meta mt-3">
            Medsols från toppen: {AXES.map((a) => a.label.toLowerCase()).join(', ')}. Ytterkanten är 100, där måttet är som bäst. Håll pekaren över en punkt för värdet.
          </p>
        </section>
      )}

      {moments.length > 0 && (
        <section className="section-group">
          <p className="micro">Ögonblick att öva på</p>
          <h2 className="h-section mt-2">Där avslutet uteblev</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {moments.map(({ c, s }) => (
              <Link key={`${c.id}${s.timestamp}`} href={`/calls/${c.id}`} className="card card-pad group block transition-transform hover:-translate-y-0.5">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="flex items-center gap-2 text-muted">
                    <i className="size-1.5 rounded-full bg-miss" aria-hidden />
                    Missat avslut · {s.timestamp}
                  </span>
                  <span className="text-faint">{c.seller_name}</span>
                </div>
                <p className="mt-3 text-[18px] leading-snug tracking-[-0.015em]">
                  ”{s.quote}”
                </p>
                {c.analysis?.suggested_close && (
                  <p className="mt-4 border-t border-line pt-3 text-[13px] text-muted">
                    <span className="text-ink">Säg i stället: </span>
                    {c.analysis.suggested_close}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      <Patterns report={patterns} />
    </div>
  )
}
