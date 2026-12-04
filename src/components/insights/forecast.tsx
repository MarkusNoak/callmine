import Link from 'next/link'
import { ForecastChart } from '@/components/insights/forecast-chart'
import { CLOSE_IN_MONTH, type Forecast } from '@/lib/insights/forecast'
import { formatMoney } from '@/lib/utils'

const one = (x: number) => x.toFixed(1).replace('.', ',')

/** Prognosen på resultatsidan: talet, bandet, kurvan och vad den bygger på. */
export function ForecastPanel({ f }: { f: Forecast }) {
  const parts = [
    {
      label: 'Vunnet hittills',
      value: f.won,
      note: `${f.wonCount} ${f.wonCount === 1 ? 'affär' : 'affärer'} sedan den 1 ${f.month}`,
      tone: 'fc-part-won',
    },
    {
      label: 'Öppna leads',
      value: f.open.value,
      note: `${f.open.count} öppna på ${formatMoney(f.open.pipeline)}, viktade med poängen${f.calibration.trusted ? ` × ${one(f.calibration.factor)} i träffsäkerhet` : ''}`,
      tone: 'fc-part-open',
    },
    {
      label: 'Nya leads i samma takt',
      value: f.runRate.value,
      note: `${one(f.runRate.leadsPerDay)} leads om dagen × ${f.daysLeft} dagar kvar, ${Math.round(CLOSE_IN_MONTH * 100)} % hinner stänga`,
      tone: 'fc-part-run',
    },
  ]
  const total = Math.max(
    1,
    parts.reduce((s, p) => s + p.value, 0),
  )

  return (
    <section className="card card-glow instr mt-6 p-6 sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[5fr_7fr] lg:items-center">
        <div>
          <p className="rule micro">Prognos för {f.month}</p>
          <p className="mt-5 text-[14px] text-muted">Med nuvarande takt landar ni på</p>
          <p className="display glow-text mt-2 text-[48px] text-gold-soft sm:text-[64px]">{formatMoney(f.expected)}</p>
          <p className="mt-2 font-mono text-[12px] text-muted tabular-nums">
            {formatMoney(f.low)} – {formatMoney(f.high)}
            <span className="ml-2 text-faint">ungefär 8 av 10 gånger</span>
          </p>

          <div className="fc-stack mt-6" aria-hidden>
            {parts.map((p) => (
              <i key={p.label} className={p.tone} style={{ width: `${(p.value / total) * 100}%` }} />
            ))}
          </div>
          <ul className="mt-4 space-y-3">
            {parts.map((p) => (
              <li key={p.label} className="grid grid-cols-[10px_1fr_auto] items-baseline gap-3">
                <i className={`fc-swatch ${p.tone}`} aria-hidden />
                <div className="min-w-0">
                  <p className="text-[13.5px]">{p.label}</p>
                  <p className="text-[11.5px] text-faint">{p.note}</p>
                </div>
                <p className="text-[14px] tabular-nums">{formatMoney(p.value)}</p>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <ForecastChart f={f} />
          <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
            Dag {f.day} av {f.daysInMonth}. Den heldragna linjen är vunnet per dag, den streckade är prognosen och fältet är
            spannet.
            {f.calibration.trusted
              ? ` Poängen justeras efter hur ofta ${f.calibration.decided} avgjorda leads faktiskt blev affär.`
              : ` Poängen används som den är: ${f.calibration.decided} avgjorda leads räcker inte för att justera den.`}{' '}
            Antagandet att {Math.round(CLOSE_IN_MONTH * 100)} % av nya leads hinner stänga är en schablon. Churnrisker räknas inte
            in.
          </p>
        </div>
      </div>
    </section>
  )
}

/** En rad på översikten som leder till prognosen. */
export function ForecastLine({ f }: { f: Forecast }) {
  return (
    <Link href="/resultat" className="forecast-line card group">
      <span className="micro">Prognos för {f.month}</span>
      <span className="text-[15px] text-gold-soft tabular-nums">{formatMoney(f.expected)}</span>
      <span className="hidden font-mono text-[11px] text-faint tabular-nums sm:inline">
        {formatMoney(f.low)} – {formatMoney(f.high)}
      </span>
      <span className="ml-auto text-[12px] text-muted transition-colors group-hover:text-ink">
        {f.daysLeft} dagar kvar <span aria-hidden>›</span>
      </span>
    </Link>
  )
}
