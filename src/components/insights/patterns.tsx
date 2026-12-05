import Link from 'next/link'
import { MIN_CALLS, type Pattern, type PatternReport, type Tally } from '@/lib/insights/patterns'

const pct = (x: number) => `${Math.round(x * 100)} %`
const pp = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${Math.round(Math.abs(x) * 100)}`

/** Stapel från mitten: åt höger hjälper, åt vänster stjälper. */
function LiftBar({ lift }: { lift: number }) {
  const w = Math.min(50, Math.abs(lift) * 50)
  return (
    <span className="lift-bar" aria-hidden>
      <i className={lift >= 0 ? 'lift-up' : 'lift-down'} style={{ width: `${w}%`, [lift >= 0 ? 'left' : 'right']: '50%' }} />
    </span>
  )
}

function Row({ p }: { p: Pattern }) {
  const enough = p.present >= MIN_CALLS && p.absent > 0
  return (
    <li className={`pattern-row ${enough ? '' : 'pattern-thin'}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-[14px]">{p.kind === 'phrase' ? `”${p.label}”` : p.label}</p>
        <span
          className={`shrink-0 font-mono text-[12px] tabular-nums ${!enough ? 'text-faint' : 'text-ink'}`}
        >
          {enough ? `${pp(p.lift)} pe` : '—'}
        </span>
      </div>
      {enough ? (
        <>
          <LiftBar lift={p.lift} />
          <p className="font-mono text-[10.5px] tracking-[0.04em] text-faint">
            {pct(p.ratePresent)} bra med · {pct(p.rateAbsent)} utan · underlag: {p.present} av {p.present + p.absent} samtal
          </p>
          {p.example && (
            <Link href={`/calls/${p.example.callId}`} className="pattern-quote">
              <span className="font-mono text-[10px] text-faint">{p.example.at}</span> ”{p.example.quote}”
            </Link>
          )}
        </>
      ) : (
        <p className="font-mono text-[10.5px] text-faint">
          underlag: {p.present} samtal, för litet för att jämföra
          {p.absent === 0 && p.present > 0 ? ', finns i alla' : ''}
        </p>
      )}
    </li>
  )
}

function TallyList({ title, items, empty }: { title: string; items: Tally[]; empty: string }) {
  return (
    <section className="card instr card-pad">
      <p className="rule micro">{title}</p>
      {items.length ? (
        <ul className="mt-4 space-y-3.5">
          {items.map((t) => (
            <li key={t.label}>
              <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                <span className="min-w-0 truncate">{t.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-faint tabular-nums">
                  {t.calls} samtal · {t.won} vunna
                </span>
              </div>
              <span className="tally-bar" aria-hidden>
                <i style={{ width: `${Math.max(4, t.wonRate * 100)}%` }} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-[13px] text-muted">{empty}</p>
      )}
      {items.length > 0 && <p className="mt-4 text-[11.5px] text-faint">Stapeln är andelen som ändå blev affär.</p>}
    </section>
  )
}

export function Patterns({ report }: { report: PatternReport }) {
  const { helps, hurts, behaviours } = report
  return (
    <section className="section-group">
      <p className="micro">Mönster i samtalen</p>
      <h2 className="h-section mt-2">Det säljarna säger i de bästa samtalen</h2>
      <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
        Säljarens repliker i {report.total} samtal, varav {report.good} blev affär eller fick minst 75 i poäng. Siffran är
        skillnaden i andel bra samtal med och utan, i procentenheter. Det är samband, inte orsaker, och med få samtal kan en enda
        affär flytta allt.
      </p>

      {report.total < MIN_CALLS ? (
        <p className="card-quiet mt-5 p-6 text-[13px] text-muted">
          För få samtal med transkript för att jämföra. Mönstren visas när fler samtal är analyserade.
        </p>
      ) : (
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <section className="card instr card-pad">
            <p className="rule micro">Beteenden</p>
            <ul className="mt-2">
              {behaviours.map((p) => (
                <Row key={p.key} p={p} />
              ))}
            </ul>
          </section>
          <section className="card instr card-pad">
            <p className="rule micro">
              <span className="flex items-center gap-2">
                <i className="size-1.5 rounded-full bg-buy" aria-hidden />
                Fraser som hjälper
              </span>
            </p>
            <ul className="mt-2">
              {helps.map((p) => (
                <Row key={p.key} p={p} />
              ))}
              {helps.length === 0 && (
                <li className="pattern-row text-[13px] text-muted">Ingen fras återkommer i minst {MIN_CALLS} samtal än.</li>
              )}
            </ul>
          </section>
          <section className="card instr card-pad">
            <p className="rule micro">
              <span className="flex items-center gap-2">
                <i className="size-1.5 rounded-full bg-churn" aria-hidden />
                Fraser som stjälper
              </span>
            </p>
            <ul className="mt-2">
              {hurts.map((p) => (
                <Row key={p.key} p={p} />
              ))}
              {hurts.length === 0 && (
                <li className="pattern-row text-[13px] text-muted">Ingen fras återkommer i minst {MIN_CALLS} samtal än.</li>
              )}
            </ul>
          </section>
        </div>
      )}

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <TallyList title="Vanligaste invändningarna" items={report.objections} empty="Inga invändningar noterade än." />
        <TallyList title="Konkurrenter som nämns" items={report.competitors} empty="Inga konkurrenter nämnda än." />
      </div>
    </section>
  )
}
