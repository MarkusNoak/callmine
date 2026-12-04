'use client'

import { useEffect, useState } from 'react'

// Två varv siffror, så att 9 kan rulla vidare framåt till 0 i stället för bakåt.
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

const numberOf = (text: string) => Number(text.replace(/\D/g, '')) || 0

/**
 * En siffra i räkneverket. När talet växer och siffran går förbi 9 rullar den
 * vidare in på andra varvet och hoppar sedan osynligt tillbaka till första.
 */
function Column({ digit, up, delay }: { digit: number; up: boolean; delay: number }) {
  const [s, setS] = useState({ digit, pos: digit, snap: false })
  if (s.digit !== digit) setS({ digit, pos: up && digit < s.digit ? digit + 10 : digit, snap: false })
  useEffect(() => {
    if (!s.snap) return
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setS((x) => ({ ...x, snap: false }))))
    return () => cancelAnimationFrame(id)
  }, [s.snap])
  return (
    <span className="roll" aria-hidden>
      <span
        className={s.snap ? 'snap' : undefined}
        style={{ '--d': s.pos, '--delay': `${delay}s` } as React.CSSProperties}
        onTransitionEnd={() => s.pos >= 10 && setS((x) => ({ ...x, pos: x.pos - 10, snap: true }))}
      >
        {DIGITS.map((d, i) => (
          <i key={i}>{d}</i>
        ))}
      </span>
    </span>
  )
}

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
  const [prev, setPrev] = useState({ text, up: true })
  if (prev.text !== text) setPrev({ text, up: numberOf(text) >= numberOf(prev.text) })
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
          <Column key={pos} digit={Number(ch)} up={prev.up} delay={delay + pos * 0.05} />
        ) : (
          <span key={pos} aria-hidden className="whitespace-pre">
            {ch}
          </span>
        )
      })}
    </span>
  )
}
