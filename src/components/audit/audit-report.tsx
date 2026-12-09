import Link from 'next/link'
import { LeakPanel } from '@/components/insights/leak-flow'
import { Mark } from '@/components/ui/mark'
import { SignalTag } from '@/components/ui/tag'
import type { AuditReport as Report, CallToday } from '@/lib/audit/report'
import { shortKr } from '@/lib/insights/leak'
import type { Tally } from '@/lib/insights/patterns'
import { ROI } from '@/lib/roi'
import { formatMoney } from '@/lib/utils'
import { PrintButton } from './print-button'
import { ShareLink } from './share-link'
import { YearEstimate } from './year-estimate'

/**
 * Rapporten för en samtalsrevision. Samma komponent visas i appen
 * (/revision/[id]) och bakom delningslänken (/r/[token]). I appen länkar
 * kunderna till samtalen och delningslänken går att skapa; den delade
 * versionen är bara läsbar och länkar inte in i appen.
 */

const pct = (x: number) => `${Math.round(x * 100)} %`
const n = (x: number) => x.toLocaleString('sv-SE')

const longDate = (iso: string) =>
  new Intl.DateTimeFormat('sv-SE', { dateStyle: 'long', timeZone: 'Europe/Stockholm' }).format(new Date(iso))

/**
 * Förifylld volym i uppräkningen: fyra gånger revisionens samtal, som om
 * revisionen vore ungefär en veckas samtal. Lågt hellre än högt; kunden ändrar den.
 */
const defaultMonthly = (analysed: number) => Math.max(40, Math.round((analysed * 4) / 10) * 10)

export function AuditReportView({
  report,
  shared = false,
  share,
  contactHref,
}: {
  report: Report
  /** Den publika, läsbara versionen bakom delningslänken. */
  shared?: boolean
  /** I appen: delningslänkens nuvarande token och appens adress. */
  share?: { token: string | null; origin: string }
  /** Mejl till Callmine om NEXT_PUBLIC_CONTACT_EMAIL är satt, annars bokningsformuläret. */
  contactHref: string
}) {
  const { audit, flow } = report
  const done = audit.status === 'done' && report.pending === 0

  return (
    <article className="audit-report page-stack">
      <header className="page-head flex flex-wrap items-end justify-between gap-6 pt-4 pb-4 max-sm:pt-1 max-sm:pb-2">
        <div className="max-w-3xl">
          <p className="micro mb-4 flex flex-wrap items-center gap-3">
            <span className="audit-print-mark" aria-hidden>
              <Mark className="size-4" />
            </span>
            Samtalsrevision
            {report.example && <span className="lf-example">Exempel</span>}
          </p>
          <h1 className="h-page">{audit.name}</h1>
          <p className="lede mt-4">
            {n(report.analysed)} säljsamtal genomlyssnade och analyserade av Callmine
            {audit.finished_at ? `, ${longDate(audit.finished_at)}` : ''}. Alla belopp och citat kommer ur samtalen.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          <PrintButton />
          {!shared && (
            <Link href="/revision" className="btn btn-ghost">
              Alla revisioner
            </Link>
          )}
        </div>
      </header>

      {report.example && (
        <p className="card-quiet px-5 py-4 text-[13.5px] text-muted">
          Exempel. Det här är en påhittad revision byggd på exempelsamtalen, så att du ser hur rapporten ser ut. Bolagen och
          beloppen finns inte på riktigt.
        </p>
      )}

      {!done && (
        <p className="card-quiet px-5 py-4 text-[13.5px] text-muted" role="status">
          Revisionen är inte klar: {n(report.analysed)} av {n(report.total)} samtal är analyserade
          {report.failed > 0 ? `, ${n(report.failed)} gick inte att analysera` : ''}. Siffrorna räknas om när resten är klart.
        </p>
      )}

      <Hero report={report} />

      <CallTodayList items={report.callToday} linkCalls={!shared} />

      <section className="card instr card-pad card-pad-lg audit-block" aria-label="Var pengarna läcker">
        <LeakPanel flow={flow} uid={`leak-${shared ? 'r' : 'a'}-${audit.id}`} />
      </section>

      <PatternsSection report={report} />

      {report.analysed > 0 && flow.total > 0 && (
        <YearEstimate found={flow.total} analysed={report.analysed} recover={ROI.recover} defaultMonthly={defaultMonthly(report.analysed)} />
      )}

      <NextStep href={contactHref} />

      {!shared && share && <ShareLink auditId={audit.id} initialToken={share.token} origin={share.origin} />}

      <footer className="audit-foot text-[12px] leading-relaxed text-faint">
        <p>
          Beloppen är säljarens eget värde där det finns, annars analysens uppskattning utifrån det som sades i samtalet, till
          exempel antal användare och nämnda priser. Samtal utan underlag räknas som 0 kr. Förlorat betyder avfärdat, nej från
          kunden eller orört i över en månad. På spel betyder att ingen har följt upp än, eller att uppföljningen har stannat.
        </p>
        <p className="mt-2 flex items-center gap-2">
          <Mark className="size-3.5" /> Callmine. Affärerna som redan finns i era samtal.
        </p>
      </footer>
    </article>
  )
}

function Hero({ report }: { report: Report }) {
  const { flow } = report
  const stats = [
    { label: 'Samtal analyserade', value: n(report.analysed), note: report.total > report.analysed ? `av ${n(report.total)} inskickade` : 'alla inskickade' },
    { label: 'Med köpsignal', value: pct(report.buyingShare), note: `${n(report.buyingCalls)} samtal där kunden ville något` },
    { label: 'Förlorat', value: formatMoney(flow.lost), note: 'avfärdat, nej eller bortglömt' },
    { label: 'På spel', value: formatMoney(flow.atRisk), note: 'går fortfarande att ringa' },
  ]
  return (
    <section className="card card-pad card-pad-lg audit-block" aria-label="Sammanfattning">
      <p className="micro">Det här hittade vi</p>
      <p className="audit-hero-line mt-6">
        I {n(report.analysed)} samtal hittade vi
      </p>
      <p className="num-hero money mt-2">{formatMoney(flow.total)}</p>
      <p className="audit-hero-line mt-3">i affärer som glidit iväg.</p>

      <dl className="audit-stats mt-10">
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="stat-label">{s.label}</dt>
            <dd className="num-md mt-3">{s.value}</dd>
            <dd className="mt-2 text-[12.5px] text-muted">{s.note}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function CallTodayList({ items, linkCalls }: { items: CallToday[]; linkCalls: boolean }) {
  return (
    <section className="card overflow-hidden audit-block" aria-labelledby="ring-i-dag">
      <div className="card-head">
        <h2 id="ring-i-dag" className="micro">
          Ring i dag
        </h2>
        <span className="meta">{items.length ? `De ${items.length === 1 ? 'en kund' : `${n(items.length)} kunderna`} med mest att hämta` : ''}</span>
      </div>
      {items.length === 0 ? (
        <p className="border-t border-line px-6 py-6 text-[14px] text-muted">
          Inga öppna affärer att ringa. Antingen är allt redan uppföljt, eller så fanns inga köpsignaler i samtalen.
        </p>
      ) : (
        <ol>
          {items.map((c, i) => (
            <li key={c.callId} className="audit-call border-t border-line px-6 py-6">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <p className="flex items-baseline gap-3">
                  <span className="font-mono text-[12px] text-faint tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                  {linkCalls ? (
                    <Link href={`/calls/${c.callId}`} className="h-card underline-offset-4 hover:underline">
                      {c.customer}
                    </Link>
                  ) : (
                    <span className="h-card">{c.customer}</span>
                  )}
                  {c.contact && <span className="text-[13px] text-muted">{c.contact}</span>}
                </p>
                <p className="money text-[17px]">{c.value > 0 ? formatMoney(c.value) : 'Värde okänt'}</p>
              </div>
              <div className="mt-4 grid gap-5 md:grid-cols-[1.1fr_1fr]">
                <div>
                  <SignalTag type={c.type} />
                  <blockquote className="audit-quote mt-2">”{c.quote}”</blockquote>
                  {c.why && <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{c.why}</p>}
                </div>
                {c.opener && (
                  <div className="audit-opener">
                    <p className="stat-label">Öppna samtalet med</p>
                    <p className="mt-2 text-[14px] leading-relaxed">”{c.opener}”</p>
                    <p className="mt-3 font-mono text-[11px] text-faint">
                      {c.seller ? `${c.seller} · ` : ''}chans {c.score} av 100
                    </p>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** Staplar efter antal samtal, längst stapel för det vanligaste. */
function CountList({ items, empty }: { items: Tally[]; empty: string }) {
  const max = Math.max(1, ...items.map((t) => t.calls))
  if (!items.length) return <p className="mt-4 text-[13px] text-muted">{empty}</p>
  return (
    <ul className="mt-4 space-y-3.5">
      {items.map((t) => (
        <li key={t.label}>
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="min-w-0">{t.label}</span>
            <span className="shrink-0 font-mono text-[11px] text-faint tabular-nums">
              {t.calls} samtal
            </span>
          </div>
          <span className="audit-bar" aria-hidden>
            <i style={{ width: `${Math.max(4, (t.calls / max) * 100)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

function PatternsSection({ report }: { report: Report }) {
  const { missedCloses, sellers } = report
  return (
    <section className="section-group audit-block" aria-labelledby="monster">
      <p className="micro">Mönster</p>
      <h2 id="monster" className="h-section mt-2">
        Det som kom tillbaka i samtalen
      </h2>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Räknat på {n(report.analysed)} samtal. Varje rad är antalet samtal där det förekom, inte hur många gånger det sades.
      </p>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <section className="card card-pad">
          <p className="rule micro">Vanligaste invändningarna</p>
          <CountList items={report.objections} empty="Inga invändningar i samtalen." />
        </section>
        <section className="card card-pad">
          <p className="rule micro">Konkurrenter som nämns</p>
          <CountList items={report.competitors} empty="Ingen konkurrent nämndes vid namn." />
        </section>

        <section className={`card card-pad ${sellers.length ? '' : 'md:col-span-2'}`}>
          <p className="rule micro">Missade avslut</p>
          {missedCloses.count === 0 ? (
            <p className="mt-4 text-[13px] text-muted">Inga missade avslut. När kunden ville gå vidare togs nästa steg.</p>
          ) : (
            <>
              <p className="mt-4 text-[14px]">
                I {n(missedCloses.count)} samtal ville kunden gå vidare men inget nästa steg
                bokades{missedCloses.value > 0 ? `, värt ${shortKr(missedCloses.value)}` : ''}.
              </p>
              <ul className="mt-4 space-y-3">
                {missedCloses.items.map((m) => (
                  <li key={m.callId} className="text-[13px]">
                    <p className="audit-quote-sm">”{m.quote}”</p>
                    <p className="mt-1 font-mono text-[11px] text-faint">
                      {m.seller ? `${m.seller} till ` : ''}
                      {m.customer}
                      {m.value > 0 ? ` · ${formatMoney(m.value)}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {sellers.length > 0 && (
          <section className="card card-pad">
            <p className="rule micro">Talandel per säljare</p>
            <ul className="mt-4 space-y-4">
              {sellers.map((s) => (
                <li key={s.name}>
                  <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                    <span className="min-w-0 truncate">{s.name}</span>
                    <span className="shrink-0 font-mono text-[12px] tabular-nums">
                      {s.talkShare == null ? '–' : pct(s.talkShare)}
                    </span>
                  </div>
                  <span className="audit-bar audit-talk" aria-hidden>
                    {s.talkShare != null && <i style={{ width: `${Math.round(s.talkShare * 100)}%` }} />}
                  </span>
                  <p className="mt-1 font-mono text-[10.5px] text-faint">
                    {n(s.calls)} samtal · {n(s.signalCalls)} med köpsignal
                    {s.talkShare == null ? ' · inga samtalsmått' : s.measured < s.calls ? ` · talandel mätt i ${n(s.measured)}` : ''}
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[11.5px] text-faint">
              Säljarens andel av taltiden. Strecket är hälften: till vänster om det får kunden prata mer.
            </p>
          </section>
        )}
      </div>
    </section>
  )
}

function NextStep({ href }: { href: string }) {
  return (
    <section className="card card-pad card-pad-lg audit-block audit-cta" aria-labelledby="nasta-steg">
      <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <p className="micro">Nästa steg</p>
          <h2 id="nasta-steg" className="h-section mt-3">
            Fortsätt med Callmine: 30 dagars pilot
          </h2>
          <ul className="audit-steps mt-5 text-[14px] leading-relaxed text-muted">
            <li>Vi kopplar telefonin, så analyseras varje samtal automatiskt utan att säljarna gör något.</li>
            <li>Säljarna får ringlistan varje morgon, med kundens egna ord och en färdig öppningsreplik.</li>
            <li>Efter 30 dagar ser ni i kronor vad som hittades och vad som blev affär.</li>
          </ul>
        </div>
        <a href={href} className="btn btn-lg btn-primary justify-self-start">
          Starta piloten
        </a>
      </div>
    </section>
  )
}
