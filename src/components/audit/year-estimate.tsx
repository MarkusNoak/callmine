'use client'

import { useId, useState } from 'react'
import { formatMoney } from '@/lib/utils'

const MAX_CALLS = 100_000
const ORDINAL: Record<number, string> = { 2: 'andra', 3: 'tredje', 4: 'fjärde', 5: 'femte', 10: 'tionde' }

/**
 * "Vad det betyder per år": revisionens belopp per samtal, uppräknat till
 * kundens egen samtalsvolym. Volymen går att ändra och allt räknas om direkt.
 * Varje steg i uträkningen står utskrivet, så att antagandet syns.
 */
export function YearEstimate({
  found,
  analysed,
  recover,
  defaultMonthly,
}: {
  /** Förlorat plus på spel i revisionen. */
  found: number
  analysed: number
  /** Andelen som räknas som möjlig att vinna tillbaka, 0–1. */
  recover: number
  defaultMonthly: number
}) {
  const inputId = useId()
  const [raw, setRaw] = useState(String(defaultMonthly))
  const parsed = Math.round(Number(raw.replace(/\s/g, '')))
  const monthly = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, MAX_CALLS) : 0

  const perCall = analysed > 0 ? found / analysed : 0
  const month = perCall * monthly
  const year = month * 12
  const winnable = year * recover
  const pct = `${Math.round(recover * 100)} %`
  const n = (x: number) => x.toLocaleString('sv-SE')

  return (
    <section className="card card-pad card-pad-lg audit-block" aria-labelledby={`${inputId}-h`}>
      <div className="flex flex-wrap items-center gap-3">
        <p className="micro">Vad det betyder per år</p>
        <span className="audit-tag">Uppskattning</span>
      </div>
      <h2 id={`${inputId}-h`} className="h-section mt-3 max-w-2xl">
        Om samma andel gäller för era cirka{' '}
        <label htmlFor={inputId} className="sr-only">
          Samtal per månad
        </label>
        <input
          id={inputId}
          inputMode="numeric"
          className="audit-input"
          value={raw}
          onChange={(e) => setRaw(e.target.value.replace(/[^\d\s]/g, '').slice(0, 7))}
          aria-describedby={`${inputId}-hint`}
        />{' '}
        samtal per månad
      </h2>
      <p id={`${inputId}-hint`} className="mt-2 text-[13px] text-muted no-print">
        Förifyllt med fyra gånger revisionens {n(analysed)} samtal. Ändra till er egen volym så räknas allt om.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <div>
          <p className="stat-label">Går att vinna tillbaka, räknat försiktigt</p>
          <p className="num-lg money mt-3">{formatMoney(winnable)}</p>
          <p className="mt-2 text-[13.5px] text-muted">per år, med {n(monthly)} samtal i månaden.</p>
        </div>

        <dl className="audit-math">
          <div>
            <dt>I revisionen</dt>
            <dd>
              {formatMoney(found)} i {n(analysed)} samtal ={' '}
              <strong className="font-normal text-ink">{formatMoney(perCall)} per samtal</strong>
            </dd>
          </div>
          <div>
            <dt>Per månad</dt>
            <dd>
              {formatMoney(perCall)} × {n(monthly)} samtal = <strong className="font-normal text-ink">{formatMoney(month)}</strong>
            </dd>
          </div>
          <div>
            <dt>Per år</dt>
            <dd>
              {formatMoney(month)} × 12 = <strong className="font-normal text-ink">{formatMoney(year)}</strong> som glider iväg
            </dd>
          </div>
          <div>
            <dt>Försiktigt</dt>
            <dd>
              Vi räknar bara med {pct} av det, ungefär var {ORDINAL[Math.round(1 / recover)] ?? `${n(Math.round(1 / recover))}:e`} krona:{' '}
              <strong className="font-normal text-ink">{formatMoney(winnable)}</strong>
            </dd>
          </div>
        </dl>
      </div>

      <p className="mt-8 max-w-2xl text-[12.5px] leading-relaxed text-faint">
        Antagandet är att samtalen i revisionen liknar era övriga samtal. Det är en uppskattning, inget löfte: med få samtal kan
        en enda stor affär flytta beloppet mycket.
      </p>
    </section>
  )
}
