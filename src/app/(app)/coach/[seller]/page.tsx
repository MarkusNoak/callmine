import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { customerOf, LeadTable } from '@/components/calls/lead-table'
import { RadarLegend, SellerRadar } from '@/components/insights/seller-radar'
import { Avatar } from '@/components/ui/mark'
import { NotConfigured } from '@/components/ui/page-head'
import { Score } from '@/components/ui/score'
import { isReady, listCallMetrics, listCalls } from '@/lib/data'
import { formatMoney, formatNumber } from '@/lib/utils'
import { avg, profile } from '@/lib/coach'
import { radar } from '@/lib/insights/radar'
import { listPatternCalls } from '@/lib/insights/transcripts'

/** En säljare: hur samtalen går jämfört med teamets bästa, vad som kan bli bättre och vilka leads som väntar. */
export default async function SellerCoach({ params }: { params: Promise<{ seller: string }> }) {
  await connection()
  if (!isReady()) return <NotConfigured />
  const name = decodeURIComponent((await params).seller)
  const [metrics, calls, transcripts] = await Promise.all([listCallMetrics(), listCalls(), listPatternCalls()])
  const all = metrics.filter((c) => c.analysis && c.voice_metrics)
  const mine = all.filter((c) => (c.seller_name ?? 'Okänd säljare') === name)
  if (!mine.length) notFound()
  const best = profile(all.filter((c) => c.lead_status === 'won' || (c.score ?? 0) >= 75))
  const me = profile(mine)
  const leads = calls.filter((c) => c.seller_name === name && c.is_lead && (c.lead_status === 'new' || c.lead_status === 'contacted'))
  const pipeline = leads.reduce((s, c) => s + (c.deal_value ?? 0), 0)
  const missed = mine.flatMap((c) => (c.analysis?.signals ?? []).filter((s) => s.type === 'missed_close').map((s) => ({ c, s })))
  const myRadar = radar(
    metrics.filter((c) => (c.seller_name ?? 'Okänd säljare') === name),
    transcripts,
  )
  const teamRadar = radar(metrics, transcripts)
  const tips = mine.filter((c) => c.analysis?.coaching_tip).map((c) => ({ c, tip: c.analysis!.coaching_tip }))

  const compare = [
    {
      label: 'Taltid',
      me: `${Math.round(me.talk * 100)} %`,
      best: `${Math.round(best.talk * 100)} %`,
      good: me.talk <= best.talk + 0.03,
      hint: me.talk > best.talk + 0.03 ? 'Du pratar mer än i teamets bästa samtal. Ställ en fråga till och låt kunden prata klart.' : 'I nivå med de bästa samtalen.',
    },
    {
      label: 'Ord per minut',
      me: Math.round(me.wpm).toString(),
      best: Math.round(best.wpm).toString(),
      good: Math.abs(me.wpm - best.wpm) < 12,
      hint: me.wpm > best.wpm + 12 ? 'Lite snabbare än de bästa. Sänk tempot när kunden pratar pris.' : me.wpm < best.wpm - 12 ? 'Lugnare än de bästa. Mer energi i öppningen.' : 'I nivå med de bästa samtalen.',
    },
    {
      label: 'Avbrott per samtal',
      me: formatNumber(me.interruptions, 1),
      best: formatNumber(best.interruptions, 1),
      good: me.interruptions <= best.interruptions + 0.5,
      hint: me.interruptions > best.interruptions + 0.5 ? 'Fler avbrott än de bästa. Vänta en sekund extra innan du svarar.' : 'I nivå med de bästa samtalen.',
    },
  ]

  return (
    <div>
      <Link href="/coach" className="text-[13px] text-muted hover:text-ink">
        ← Coach
      </Link>
      <header className="mt-6 mb-10 flex flex-wrap items-center gap-5">
        <Avatar name={name} className="size-16 text-[18px]" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] text-muted">Säljare</p>
          <h1 className="display text-[40px] sm:text-[52px]">{name}</h1>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-[22px] tabular-nums">{formatMoney(pipeline)}</p>
            <p className="font-mono text-[10px] tracking-[0.1em] text-faint uppercase">{leads.length} leads att ringa</p>
          </div>
          <Score value={Math.round(avg(mine.map((c) => c.score ?? 0)))} large />
        </div>
      </header>

      <section className="grid gap-5 md:grid-cols-3">
        {compare.map((x) => (
          <article key={x.label} className="card card-glow p-6">
            <p className="micro">{x.label}</p>
            <div className="mt-5 flex items-end gap-6">
              <div>
                <p className={`display glow-text text-[44px] ${x.good ? 'text-ok' : 'text-gold-soft'}`}>{x.me}</p>
                <p className="mt-1 font-mono text-[10px] tracking-[0.1em] text-faint uppercase">{name.split(' ')[0]}</p>
              </div>
              <div className="pb-1">
                <p className="text-[22px] text-muted">{x.best}</p>
                <p className="mt-1 font-mono text-[10px] tracking-[0.1em] text-faint uppercase">Teamets bästa</p>
              </div>
            </div>
            <p className="mt-5 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">{x.hint}</p>
          </article>
        ))}
      </section>
      <p className="mt-3 text-[12px] text-faint">Byggt av {me.n} samtal. Måtten är indikationer, inte facit.</p>

      <section className="card mt-8 grid items-center gap-8 p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div>
          <p className="micro">Säljarens radar</p>
          <p className="mt-2 text-[13px] text-muted">
            Varje axel går från 0 i mitten till 100 i kanten, där 100 är bra. Den streckade skuggan är teamets snitt.
          </p>
          <div className="mt-4">
            <SellerRadar axes={myRadar} team={teamRadar} uid="seller" size="lg" name={name} />
          </div>
        </div>
        <RadarLegend axes={myRadar} team={teamRadar} />
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <p className="micro px-6 pt-5 pb-3">Att göra bättre</p>
          <ul>
            {tips.map(({ c, tip }) => (
              <li key={c.id} className="group relative border-t border-line px-6 py-4 transition-colors hover:bg-white/[0.03]">
                <p className="text-[14px] leading-relaxed">{tip}</p>
                <Link href={`/calls/${c.id}`} className="mt-1 block text-[12px] text-faint after:absolute after:inset-0 group-hover:text-ink">
                  Samtalet med {customerOf(c)}
                </Link>
              </li>
            ))}
            {!tips.length && <li className="border-t border-line px-6 py-6 text-[14px] text-muted">Inga tips ännu.</li>}
          </ul>
        </section>
        <section className="card overflow-hidden">
          <p className="micro px-6 pt-5 pb-3">Missade avslut</p>
          <ul>
            {missed.map(({ c, s }) => (
              <li key={`${c.id}${s.timestamp}`} className="group relative border-t border-line px-6 py-4 transition-colors hover:bg-white/[0.03]">
                <p className="text-[14px] leading-relaxed">”{s.quote}”</p>
                <p className="mt-1 text-[12px] text-muted">{s.explanation}</p>
                <Link href={`/calls/${c.id}`} className="mt-1 block font-mono text-[11px] text-faint after:absolute after:inset-0 group-hover:text-ink">
                  {customerOf(c)} · {s.timestamp}
                </Link>
              </li>
            ))}
            {!missed.length && <li className="border-t border-line px-6 py-6 text-[14px] text-muted">Inga missade avslut. Snyggt.</li>}
          </ul>
        </section>
      </div>

      {leads.length > 0 && (
        <section className="card mt-8 overflow-hidden">
          <div className="flex items-baseline justify-between px-6 pt-5 pb-3">
            <h2 className="micro">Leads att ringa</h2>
            <span className="text-xs text-muted">{leads.length} leads</span>
          </div>
          <LeadTable calls={leads} />
        </section>
      )}
    </div>
  )
}
