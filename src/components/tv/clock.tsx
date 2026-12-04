'use client'

import { useSyncExternalStore } from 'react'

const TZ = 'Europe/Stockholm'
const time = new Intl.DateTimeFormat('sv-SE', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: TZ })
const date = new Intl.DateTimeFormat('sv-SE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ })

const subscribe = (tick: () => void) => {
  const id = setInterval(tick, 1000)
  return () => clearInterval(id)
}
// En sträng per sekund: samma värde mellan tickarna, så att React inte ritar om i onödan.
const snapshot = () => `${time.format(new Date())}|${date.format(new Date())}`
// På servern finns ingen tid att visa; klockan fylls i direkt i webbläsaren.
const serverSnapshot = () => null

/** Stor klocka i svensk tid, läsbar på avstånd. */
export function TvClock() {
  const now = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const [t, d] = now ? now.split('|') : ['--:--:--', '']
  const [hh, mm, ss] = t.split(':')
  return (
    <div className="tv-clock" aria-label={now ? `Klockan ${hh}:${mm}` : undefined}>
      <time className="tv-clock-time">
        {hh}
        <span className="tv-clock-colon">:</span>
        {mm}
        <span className="tv-clock-sec">{ss}</span>
      </time>
      <span className="tv-clock-date">{d}</span>
    </div>
  )
}
