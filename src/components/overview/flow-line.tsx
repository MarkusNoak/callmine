import { Rolling } from '../ui/rolling'

type Stop = { label: string; value: string; note?: string; live?: string; raw?: number; format?: 'money' | 'int' }

/**
 * Flödet från samtal till pengar som en lång tunn linje: varje steg är en
 * punkt på linjen med sitt tal ovanför. Linjen mörknar mot slutet, där
 * pengarna finns.
 */
export function FlowLine({ stops }: { stops: Stop[] }) {
  return (
    <div>
      <div className="grid gap-6 sm:grid-cols-3">
        {stops.map((s, i) => (
          <div key={s.label} className={i === 0 ? '' : i === stops.length - 1 ? 'sm:text-right' : 'sm:text-center'}>
            <p className="micro">{s.label}</p>
            <Rolling
              text={s.value}
              live={s.live}
              value={s.raw}
              format={s.format}
              delay={0.2 + i * 0.15}
              className="mt-2 text-[30px] tracking-[-0.04em] sm:text-[34px]"
            />
            {s.note && <p className="mt-1 text-xs text-muted">{s.note}</p>}
          </div>
        ))}
      </div>
      <div className="relative mt-6 hidden h-3 sm:block" aria-hidden>
        <svg viewBox="0 0 1000 12" preserveAspectRatio="none" className="draw absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id="flow" gradientUnits="userSpaceOnUse" x1="0" x2="1000" y1="0" y2="0">
              <stop offset="0" stopColor="#3a3b45" />
              <stop offset="0.55" stopColor="#8f93b8" />
              <stop offset="1" stopColor="#e9d8a6" />
            </linearGradient>
          </defs>
          <line x1="0" y1="6" x2="1000" y2="6" stroke="#ffffff" strokeOpacity=".08" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <line
            x1="0"
            y1="6"
            x2="1000"
            y2="6"
            stroke="url(#flow)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {[0, 1.7].map((d) => (
          <span
            key={d}
            className="run absolute top-1/2 h-[3px] w-10 -translate-x-full -translate-y-1/2 rounded-full bg-gradient-to-r from-transparent to-gold shadow-[0_0_12px_2px_rgb(201_162_58/.45)]"
            style={{ animationDelay: `${d}s` }}
          />
        ))}
        {stops.map((s, i) => (
          <i
            key={s.label}
            className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-paper"
            style={{
              left: `${(i / (stops.length - 1)) * 100}%`,
              background: i === stops.length - 1 ? '#e9d8a6' : i === 0 ? '#3a3b45' : '#8f93b8',
              boxShadow: i === stops.length - 1 ? '0 0 14px 2px rgb(233 216 166 / .6)' : undefined,
            }}
          />
        ))}
      </div>
    </div>
  )
}
