const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

/**
 * Ett tal som rullar fram siffra för siffra när sidan visas. Ren CSS, så det
 * fungerar utan JavaScript och står stilla för den som valt mindre rörelse.
 */
export function Rolling({ text, className = '', delay = 0 }: { text: string; className?: string; delay?: number }) {
  const chars = [...text]
  return (
    <span className={`inline-flex leading-none tabular-nums ${className}`} aria-label={text} role="img">
      {chars.map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="roll" aria-hidden>
            <span style={{ '--d': Number(ch), '--delay': `${delay + (chars.length - i) * 0.04}s` } as React.CSSProperties}>
              {DIGITS.map((d) => (
                <i key={d}>{d}</i>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} aria-hidden className="whitespace-pre">
            {ch}
          </span>
        ),
      )}
    </span>
  )
}
