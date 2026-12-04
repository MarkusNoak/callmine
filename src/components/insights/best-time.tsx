import type { CSSProperties } from 'react'
import { DAY_SHORT, MIN_CELL, MIN_TOTAL, type BestTime as BestTimeData, type Cell } from '@/lib/insights/best-time'

const pct = (x: number) => `${Math.round(x * 100)} %`
const hh = (h: number) => String(h).padStart(2, '0')

/** Tipset hamnar åt vänster eller höger i kanterna, så att det inte hamnar utanför kortet. */
function tipSide(i: number, count: number) {
  if (i < 2) return 'bt-tip-start'
  if (i > count - 3) return 'bt-tip-end'
  return 'bt-tip-center'
}

function CellView({ c, i, count }: { c: Cell; i: number; count: number }) {
  const thin = c.calls > 0 && c.calls < MIN_CELL
  return (
    <div
      className={`bt-cell ${c.calls ? '' : 'bt-empty'} ${c.best ? 'bt-best' : ''}`}
      style={{ '--v': c.level.toFixed(3) } as CSSProperties}
    >
      <span className={`bt-tip ${tipSide(i, count)}`}>
        <b>
          {DAY_SHORT[c.day]} {hh(c.hour)}–{hh(c.hour + 1)}
        </b>
        {c.calls ? (
          <>
            <span>
              {c.hits} av {c.calls} samtal med köpsignal
            </span>
            <span className="bt-tip-rate">
              {pct(c.rate)}
              {thin ? ' · tunt underlag' : c.best ? ' · bäst' : ''}
            </span>
          </>
        ) : (
          <span>Inga samtal</span>
        )}
      </span>
    </div>
  )
}

/**
 * Bästa tiden att ringa: veckodag × timme, där glöden visar hur stor andel
 * av samtalen som gav köpsignal. Server-renderad; siffrorna visas vid hover med ren CSS.
 */
export function BestTime({ data, synthetic = false }: { data: BestTimeData; synthetic?: boolean }) {
  if (!data.enough) {
    return (
      <section className="card bt-card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="micro">Bästa tiden att ringa</h2>
          <span className="font-mono text-[10.5px] text-faint tabular-nums">
            {data.total} / {MIN_TOTAL} samtal
          </span>
        </div>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">
          För lite underlag ännu. Kartan räknas fram när minst {MIN_TOTAL} analyserade samtal finns mellan 08 och 18 på vardagar.
        </p>
      </section>
    )
  }

  const count = data.hours.length
  return (
    <section className="card bt-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="micro">Bästa tiden att ringa</h2>
        <span className="font-mono text-[10.5px] text-faint tabular-nums">
          {data.total} samtal · snitt {pct(data.rate)}
          {synthetic ? ' · exempeldata' : ''}
        </span>
      </div>
      <p className="mt-2 text-[14px] leading-snug">{data.summary}</p>

      <div
        className="bt-grid mt-4"
        style={{ '--cols': count } as CSSProperties}
        role="img"
        aria-label={`Andel samtal med köpsignal per veckodag och timme. ${data.summary}.`}
      >
        <span aria-hidden />
        {data.hours.map((h) => (
          <span key={h} className="bt-axis bt-axis-x" aria-hidden>
            {hh(h)}
          </span>
        ))}
        {data.days.map((day) => (
          <div key={day} className="bt-row" aria-hidden>
            <span className="bt-axis bt-axis-y">{DAY_SHORT[day]}</span>
            {data.cells
              .filter((c) => c.day === day)
              .map((c, i) => (
                <CellView key={c.hour} c={c} i={i} count={count} />
              ))}
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-[0.08em] text-faint uppercase">
        <span className="flex items-center gap-2">
          Färre
          <i className="bt-scale" aria-hidden />
          Fler köpsignaler
        </span>
        <span className="flex items-center gap-2">
          <i className="bt-key-best" aria-hidden />
          Bäst
          {data.best ? ` · ${DAY_SHORT[data.best.day]} ${hh(data.best.hour)}` : ''}
        </span>
      </div>
    </section>
  )
}
