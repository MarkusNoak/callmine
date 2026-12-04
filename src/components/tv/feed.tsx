'use client'

import { useEffect, useState } from 'react'
import { SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'

export interface TvFeedItem {
  id: string
  title: string
  sub: string
  value: string
  signal: string
  color: string
  at: string
  fresh?: boolean
}

// Livelagret skickar signalens namn, inte typen; färgen slås upp via namnet.
const colorOf = (label: string) => {
  const type = Object.entries(SIGNAL_LABELS).find(([, l]) => l === label)?.[0]
  return SIGNAL_COLORS[type ?? ''] ?? 'var(--color-gold-soft)'
}

const clock = () => new Date().toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' })

// Fler än så får inte plats på en skärm ändå.
const MAX = 14

/**
 * De senaste möjligheterna som en lista som rinner nedåt. I exempelläget
 * lyssnar den på livelagret och lägger nya överst med ett guldsken.
 */
export function TvFeed({ items, live }: { items: TvFeedItem[]; live: boolean }) {
  const [added, setAdded] = useState<TvFeedItem[]>([])

  useEffect(() => {
    if (!live) return
    let n = 0
    const onOpportunity = (e: Event) => {
      const d = (e as CustomEvent<{ who: string; value: string; signal: string }>).detail
      if (!d) return
      const [person, company] = d.who.split(', ')
      n++
      const item: TvFeedItem = {
        id: `live-${Date.now()}-${n}`,
        title: company || person,
        sub: company ? person : '',
        value: `+${d.value}`,
        signal: d.signal,
        color: colorOf(d.signal),
        at: clock(),
        fresh: true,
      }
      setAdded((list) => [item, ...list].slice(0, MAX))
    }
    window.addEventListener('callmine:opportunity', onOpportunity)
    return () => window.removeEventListener('callmine:opportunity', onOpportunity)
  }, [live])

  const all = [...added, ...items].slice(0, MAX)

  return (
    <ol className="tv-feed" aria-live="polite">
      {all.map((it) => (
        <li
          key={it.id}
          className={`tv-feed-item${it.fresh ? ' tv-feed-new' : ''}`}
          style={{ '--c': it.color } as React.CSSProperties}
        >
          <i className="tv-feed-bar" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="tv-feed-title">{it.title}</span>
            <span className="tv-feed-meta">
              <span style={{ color: it.color }}>{it.signal}</span>
              {it.sub && <> · {it.sub}</>} · {it.at}
            </span>
          </span>
          <span className="tv-feed-value">{it.value}</span>
        </li>
      ))}
      {all.length === 0 && <li className="tv-empty">Inga möjligheter än. Nya dyker upp här direkt.</li>}
    </ol>
  )
}
