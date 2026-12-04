import { AnalysisShowMount } from './analysis-show-mount'
import { SHOW_ID, type ShowData } from '@/lib/analysis-show'

const W = 1000
const H = 200
const PAD = 14
const D = 112
const y = (v: number) => PAD + (1 - v / 100) * (H - PAD * 2)

/** JSON som går att lägga i en <script> utan att stänga den. */
const safeJson = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c')

/** Knappen som spelar upp exemplet. Fungerar utan backend. */
export function AnalysisShowButton({ target = SHOW_ID }: { target?: string }) {
  return (
    <button type="button" className="btn btn-ghost" data-show-open={target}>
      <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden>
        <path d="M8 5.5v13l10.5-6.5z" />
      </svg>
      Se hur en analys går till
    </button>
  )
}

/**
 * Scenen där en analys spelas upp. Markupen renderas här, uppspelningen sköts
 * av lib/analysis-show.ts. Exempelsamtalet ligger som JSON i sidan.
 */
export function AnalysisShow({ demo, id = SHOW_ID }: { demo: ShowData | null; id?: string }) {
  const c = D / 2
  const at = (p: number, r: number) => {
    const a = ((p / 100) * 360 - 90) * (Math.PI / 180)
    return [c + Math.cos(a) * r, c + Math.sin(a) * r]
  }
  return (
    <section id={id} className="show card card-glow instr" data-show data-kind="example" hidden aria-label="Analysen spelas upp">
      <AnalysisShowMount />
      {demo && <script type="application/json" data-show-demo dangerouslySetInnerHTML={{ __html: safeJson(demo) }} />}

      <header className="show-head">
        <div className="min-w-0">
          <p className="micro show-kind" data-show-kind>
            Exempelsamtal
          </p>
          <p className="show-title" data-show-title />
          <p className="show-note" data-show-note hidden />
        </div>
        <div className="show-tools">
          <span className="show-status" data-show-status aria-live="polite">
            Transkriberar…
          </span>
          <button type="button" className="show-icon" data-show-replay aria-label="Spela igen" title="Spela igen">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
            </svg>
          </button>
          <button type="button" className="show-icon" data-show-close aria-label="Stäng" title="Stäng">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      </header>
      <div className="show-bar">
        <i data-show-bar />
      </div>

      <div className="show-grid">
        <ol className="show-lines" data-show-lines aria-label="Transkript" />

        <div className="show-side">
          <div className="show-meters">
            <div className="show-dial" style={{ width: D, height: D }}>
              <svg viewBox={`0 0 ${D} ${D}`} aria-hidden>
                <circle cx={c} cy={c} r={c - 15} fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth=".75" />
                <circle cx={c} cy={c} r={c - 26} fill="none" stroke="#fff" strokeOpacity=".05" strokeWidth=".75" strokeDasharray="1 3" />
                {Array.from({ length: 50 }, (_, i) => i * 2).map((p) => {
                  const major = p % 10 === 0
                  const [x1, y1] = at(p, c - 2)
                  const [x2, y2] = at(p, c - (major ? 10 : 7))
                  return (
                    <line
                      key={p}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      className={major ? 'show-tick is-major' : 'show-tick'}
                      strokeWidth={major ? 1.3 : 1}
                      strokeLinecap="round"
                      data-show-tick={p}
                    />
                  )
                })}
              </svg>
              <span className="show-dial-num">
                <span data-show-score>0</span>
                <span className="show-dial-unit">procent</span>
              </span>
            </div>
            <div className="min-w-0">
              <p className="micro">Chansen till affär</p>
              <p className="micro mt-4">Uppskattat värde</p>
              <p className="show-value" data-show-value>
                –
              </p>
            </div>
          </div>

          <div className="show-curve">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id={`${id}-line`} x1="0" x2="1">
                  <stop offset="0" stopColor="#ffffff" stopOpacity=".35" />
                  <stop offset="1" stopColor="#e9d8a6" />
                </linearGradient>
                <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#b9b4ff" stopOpacity=".22" />
                  <stop offset="1" stopColor="#b9b4ff" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[25, 50, 75].map((g) => (
                <line key={g} x1="0" x2={W} y1={y(g)} y2={y(g)} stroke="#fff" strokeOpacity=".09" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
              ))}
              <path d="" fill={`url(#${id}-fill)`} data-show-area />
              <path
                d=""
                fill="none"
                stroke={`url(#${id}-line)`}
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                className="show-path"
                data-show-path
              />
            </svg>
            <div className="show-dots" data-show-dots />
          </div>

          <ul className="show-signals" data-show-signals aria-label="Signaler" />
        </div>
      </div>

      <footer className="show-end" data-show-end hidden>
        <div className="min-w-0">
          <p className="show-summary" data-show-summary />
          <p className="show-opener" data-show-opener hidden />
        </div>
        <a className="btn show-cta" href="#ladda-upp" data-show-cta>
          <span data-show-cta-label>Öppna leadet</span>
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </a>
      </footer>
    </section>
  )
}
