const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

/**
 * Ett tal som rullar fram siffra för siffra, som ett räkneverk. Kolumnerna
 * räknas från höger, så när värdet ändras rullar varje siffra vidare på sin
 * plats och nya siffror rullar in till vänster. Med `live` får talet ett
 * namn som sidans livelager kan uppdatera.
 */
export function Rolling({
  text,
  className = '',
  delay = 0,
  live,
  value,
  format,
  hook,
}: {
  text: string
  className?: string
  delay?: number
  live?: string
  value?: number
  format?: 'money' | 'int'
  /** Ett extra data-attribut som livelagret letar efter, t.ex. 'live-seller-value'. */
  hook?: string
}) {
  const chars = [...text]
  return (
    <span
      className={`inline-flex leading-none tabular-nums ${className}`}
      aria-label={text}
      role="img"
      data-live={live}
      data-value={value}
      data-format={format}
      {...(hook ? { [`data-${hook}`]: '' } : {})}
    >
      {chars.map((ch, i) => {
        const pos = chars.length - i
        return /\d/.test(ch) ? (
          <span key={pos} data-pos={pos} className="roll" aria-hidden>
            <span style={{ '--d': Number(ch), '--delay': `${delay + pos * 0.05}s` } as React.CSSProperties}>
              {DIGITS.map((d) => (
                <i key={d}>{d}</i>
              ))}
            </span>
          </span>
        ) : (
          <span key={pos} data-pos={pos} aria-hidden className="whitespace-pre">
            {ch}
          </span>
        )
      })}
    </span>
  )
}
