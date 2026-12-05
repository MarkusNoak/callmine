'use client'

import Link from 'next/link'
import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react'
import { formatMoney } from '@/lib/utils'
import { undo } from '@/lib/undo'
import { SwipeCard, type Decision } from './swipe-card'

/** Det kortet behöver om ett lead, förberett på servern. */
export interface RingLead {
  id: string
  name: string
  sub: string
  score: number | null
  value: number
  signal: string | null
  quote: string | null
  at: string | null
  opener: string | null
  phone: string | null
  contacted: boolean
}

interface State {
  queue: RingLead[]
  cursor: number
  later: RingLead[]
  done: string[]
  leaving: { id: string; dir: Decision } | null
  round: number
}

type Action =
  | { type: 'leave'; dir: Decision }
  | { type: 'advance' }
  | { type: 'restore'; lead: RingLead }
  | { type: 'again' }

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'leave': {
      const current = s.queue[s.cursor]
      if (s.leaving || !current) return s
      return { ...s, leaving: { id: current.id, dir: a.dir } }
    }
    case 'advance': {
      const lead = s.queue[s.cursor]
      if (!s.leaving || !lead) return { ...s, leaving: null }
      return {
        ...s,
        cursor: s.cursor + 1,
        leaving: null,
        later: s.leaving.dir === 'later' ? [...s.later, lead] : s.later,
        done: s.leaving.dir === 'contacted' ? [...s.done, lead.id] : s.done,
      }
    }
    case 'restore': {
      // Ångrat eller misslyckat: kortet läggs tillbaka överst.
      const queue = s.queue.filter((l) => l.id !== a.lead.id)
      const before = s.queue.findIndex((l) => l.id === a.lead.id)
      const cursor = before >= 0 && before < s.cursor ? s.cursor - 1 : s.cursor
      queue.splice(cursor, 0, a.lead)
      return { ...s, queue, cursor, done: s.done.filter((id) => id !== a.lead.id) }
    }
    case 'again':
      return { ...s, queue: s.later, cursor: 0, later: [], round: s.round + 1 }
  }
}

// Samma tid som utflygningen i mobile.css.
const FLY_MS = 320

async function markContacted(id: string) {
  const res = await fetch(`/api/calls/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ leadStatus: 'contacted' }),
  })
  if (!res.ok) throw new Error('Kunde inte spara')
}

/** Ringläget: ett lead i taget, svep höger när du har ringt och vänster för att ta det senare. */
export function SwipeDeck({ leads }: { leads: RingLead[] }) {
  const [s, dispatch] = useReducer(reducer, { queue: leads, cursor: 0, later: [], done: [], leaving: null, round: 1 })
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const current = s.queue[s.cursor]
  const visible = s.queue.slice(s.cursor, s.cursor + 3)
  const left = s.queue.slice(s.cursor).reduce((sum, l) => sum + l.value, 0)

  function decide(dir: Decision) {
    if (!current || s.leaving) return
    const lead = current
    setError(null)
    dispatch({ type: 'leave', dir })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => dispatch({ type: 'advance' }), FLY_MS)
    if (dir !== 'contacted') return
    // Som i resten av appen: inget sparas förrän ångra-tiden har gått.
    undo(
      `${lead.name} markerad som kontaktad`,
      () =>
        markContacted(lead.id).catch(() => {
          dispatch({ type: 'restore', lead })
          setError(`Kunde inte spara ${lead.name}. Kortet ligger kvar.`)
        }),
      { ms: 5000, onUndo: () => dispatch({ type: 'restore', lead }) },
    )
  }

  // Piltangenterna fungerar som knapparna, för den som går igenom listan vid datorn.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || t?.closest('input, textarea, select, [contenteditable]')) return
    if (e.key === 'ArrowRight') decide('contacted')
    else if (e.key === 'ArrowLeft') decide('later')
    else return
    e.preventDefault()
  })
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', handler)
    return () => {
      window.removeEventListener('keydown', handler)
      window.clearTimeout(timer.current)
    }
  }, [])

  const total = s.queue.length
  const position = Math.min(s.cursor + 1, total)

  return (
    <div className="ring-deck" data-ring-deck>
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="micro">{s.round > 1 ? 'Ringläge · sparade' : 'Ringläge'}</p>
          <h1 className="display mt-1.5 text-[30px]">{s.round > 1 ? 'Sparade till senare' : 'Dagens samtal'}</h1>
        </div>
        {total > 0 && current && (
          <p className="text-right font-mono text-[12px] text-muted tabular-nums" aria-live="polite">
            <span className="text-[15px] text-ink">{position}</span> av {total}
            <span className="block text-[10.5px] text-faint">{formatMoney(left)} kvar</span>
          </p>
        )}
      </header>

      {total > 0 && (
        <div className="ring-progress" aria-hidden>
          <i style={{ width: `${(Math.min(s.cursor, total) / total) * 100}%` }} />
        </div>
      )}

      {current ? (
        <>
          <div className="ring-stack">
            {/* De bakre korten först, så att det översta hamnar sist och ligger överst. */}
            {visible
              .map((lead, depth) => (
                <SwipeCard
                  key={lead.id}
                  lead={lead}
                  depth={depth}
                  leaving={s.leaving?.id === lead.id ? s.leaving.dir : null}
                  onDecide={decide}
                />
              ))
              .reverse()}
          </div>

          <div className="ring-actions">
            <button type="button" className="ring-act ring-act-later" onClick={() => decide('later')} disabled={!!s.leaving}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 5l-7 7 7 7" />
              </svg>
              Senare
            </button>
            <button type="button" className="ring-act ring-act-yes" onClick={() => decide('contacted')} disabled={!!s.leaving}>
              Ringd
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </button>
          </div>
          <p className="ring-hint">Svep höger när kunden är kontaktad, vänster för att ta det senare.</p>
        </>
      ) : (
        <Finished total={leads.length} done={s.done.length} later={s.later.length} onAgain={() => dispatch({ type: 'again' })} />
      )}

      {error && (
        <p className="mt-3 text-center text-[13px] text-bad" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function Finished({ total, done, later, onAgain }: { total: number; done: number; later: number; onAgain: () => void }) {
  return (
    <section className="ring-empty card card-glow">
      <p className="micro">{total ? 'Klart för nu' : 'Inget att ringa'}</p>
      <h2 className="display mt-3 text-[28px]">{total ? 'Listan är genomgången' : 'Inga öppna leads just nu'}</h2>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        {total
          ? `${done} ${done === 1 ? 'kontaktad' : 'kontaktade'}${later ? `, ${later} sparade till senare` : ''}.`
          : 'När nya samtal har analyserats dyker leadsen upp här, bäst först.'}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {later > 0 && (
          <button type="button" className="btn" onClick={onAgain}>
            Ta de sparade ({later})
          </button>
        )}
        <Link href="/ringlista" className="btn btn-ghost">
          Till ringlistan
        </Link>
      </div>
    </section>
  )
}
