/** En halvcirkel som visar hur stor del av värdet som är vunnet. */
export function Gauge({ part, whole }: { part: number; whole: number }) {
  const share = whole > 0 ? part / whole : 0
  const r = 34
  const len = Math.PI * r
  return (
    <div className="relative w-[96px] shrink-0" title="Vunnet som andel av vunnet plus öppen pipeline">
      <svg viewBox="0 0 84 48" className="w-full" aria-hidden>
        <defs>
          <linearGradient id="gauge" x1="0" x2="1">
            <stop offset="0" stopColor="#b9b4ff" />
            <stop offset="1" stopColor="#e9d8a6" />
          </linearGradient>
        </defs>
        <path d="M8 42 A34 34 0 0 1 76 42" fill="none" stroke="#fff" strokeOpacity=".08" strokeWidth="6" strokeLinecap="round" />
        <path
          d="M8 42 A34 34 0 0 1 76 42"
          fill="none"
          stroke="url(#gauge)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${Math.max(0.02, share) * len} ${len}`}
          style={{ filter: 'drop-shadow(0 0 6px rgb(233 216 166 / .6))' }}
        />
      </svg>
      <span className="absolute inset-x-0 top-[22px] text-center font-mono text-[13px]">{Math.round(share * 100)} %</span>
      <span className="mt-1.5 block text-center font-mono text-[9.5px] tracking-[0.1em] text-faint uppercase">Vinstandel</span>
    </div>
  )
}
