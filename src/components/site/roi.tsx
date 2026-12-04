import { RoiMount } from './site-mount'
import { ROI, roiCalc } from '@/lib/roi'

const kr = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`
const num = (n: number) => Math.round(n).toLocaleString('sv-SE')

const FIELDS = [
  { name: 'sellers', label: 'Säljare', min: 1, max: 60, step: 1, value: 8, suffix: 'st' },
  { name: 'calls', label: 'Samtal per säljare och dag', min: 5, max: 80, step: 1, value: 25, suffix: 'st' },
  { name: 'deal', label: 'Snittaffär', min: 5000, max: 300000, step: 5000, value: 25000, suffix: 'kr' },
]

/** Räknaren: hur mycket som troligen rinner ut i samtal som redan ringts. Logiken finns i lib/roi.ts. */
export function Roi() {
  const r = roiCalc(FIELDS[0].value, FIELDS[1].value, FIELDS[2].value)
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1fr]" data-roi>
      <RoiMount />
      <div className="card space-y-7 p-7">
        {FIELDS.map((f) => (
          <label key={f.name} className="block">
            <span className="flex items-baseline justify-between text-[13px] text-muted">
              {f.label}
              <span className="font-mono text-[15px] text-ink tabular-nums">
                <span data-roi-val={f.name}>{num(f.value)}</span> {f.suffix}
              </span>
            </span>
            <input
              type="range"
              name={f.name}
              min={f.min}
              max={f.max}
              step={f.step}
              defaultValue={f.value}
              className="roi-range mt-3 w-full"
              style={{ '--p': `${((f.value - f.min) / (f.max - f.min)) * 100}%` } as React.CSSProperties}
            />
          </label>
        ))}
        <p className="border-t border-line pt-5 text-[12px] leading-relaxed text-faint">
          Antaganden: i {Math.round(ROI.signalRate * 100)} av 100 samtal visar kunden intresse som ingen följer upp, och{' '}
          {Math.round(ROI.recover * 100)} % av dem blir affär när någon ringer tillbaka. {ROI.workdays} arbetsdagar i månaden. Ert eget
          utfall syns efter första veckan med riktiga samtal.
        </p>
      </div>
      <div className="card card-glow instr flex flex-col justify-between p-7">
        <div>
          <p className="micro">Varje månad</p>
          <p className="mt-4 text-[14px] text-muted">
            <span data-roi-out="month">{num(r.month)}</span> samtal, varav ungefär <span data-roi-out="missed">{num(r.missed)}</span> med en
            affär som ingen tog hand om.
          </p>
          <p className="micro mt-8">Affärer som rinner ut</p>
          <p className="display mt-2 text-[44px] tabular-nums" data-roi-out="value">
            {kr(r.value)}
          </p>
          <p className="micro mt-6">Det Callmine kan hämta hem</p>
          <p className="display glow-text mt-2 text-[56px] text-gold-soft tabular-nums" data-roi-out="won">
            {kr(r.won)}
          </p>
          <p className="mt-1 text-[13px] text-muted">
            i månaden, <span data-roi-out="year">{kr(r.won * 12)}</span> om året
          </p>
        </div>
        <a href="#boka" className="btn mt-8 self-start">
          Se det på era egna samtal
        </a>
      </div>
    </div>
  )
}
