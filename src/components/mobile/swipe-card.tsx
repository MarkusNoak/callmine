'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { Icon } from '@/components/ui/icons'
import { Score } from '@/components/ui/score'
import { SignalTag } from '@/components/ui/tag'
import { formatMoney, SIGNAL_COLORS } from '@/lib/utils'
import type { RingLead } from './swipe-deck'

export type Decision = 'contacted' | 'later'

// Så långt (px) eller så snabbt (px/ms) måste kortet dras för att räknas som ett beslut.
const DISTANCE = 110
const SPEED = 0.6

/** Ett lead som kort. Det översta kan dras åt sidan; de bakom är bara kulisser. */
export function SwipeCard({
  lead,
  depth,
  leaving,
  onDecide,
}: {
  lead: RingLead
  depth: number
  leaving: Decision | null
  onDecide: (d: Decision) => void
}) {
  const ref = useRef<HTMLElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; t: number; vx: number; lastX: number } | null>(null)
  const active = depth === 0 && !leaving

  function move(dx: number, dy: number) {
    const el = ref.current
    if (!el) return
    el.style.transform = `translate3d(${dx}px, ${dy * 0.25}px, 0) rotate(${dx / 16}deg)`
    el.style.setProperty('--swipe', String(Math.max(-1, Math.min(1, dx / DISTANCE))))
  }

  function release(decide: boolean) {
    const el = ref.current
    const d = drag.current
    drag.current = null
    if (!el || !d) return
    el.classList.remove('is-dragging')
    const dx = d.lastX - d.x
    // Inline-värdena tas bort, så att CSS-övergången antingen fjädrar tillbaka eller flyger ut.
    el.style.transform = ''
    el.style.removeProperty('--swipe')
    if (decide && (Math.abs(dx) > DISTANCE || (Math.abs(d.vx) > SPEED && Math.abs(dx) > 30))) {
      onDecide(dx > 0 ? 'contacted' : 'later')
    }
  }

  function onPointerDown(e: React.PointerEvent<HTMLElement>) {
    if (!active || e.button !== 0) return
    // Knappar och länkar i kortet ska gå att trycka på utan att kortet börjar dras.
    if ((e.target as HTMLElement).closest('a, button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.classList.add('is-dragging')
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, vx: 0, lastX: e.clientX }
  }

  function onPointerMove(e: React.PointerEvent<HTMLElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dt = Math.max(1, e.timeStamp - d.t)
    d.vx = (e.clientX - d.lastX) / dt
    d.lastX = e.clientX
    d.t = e.timeStamp
    move(e.clientX - d.x, e.clientY - d.y)
  }

  const color = SIGNAL_COLORS[lead.signal ?? ''] ?? 'var(--color-gold-soft)'

  return (
    <article
      ref={ref}
      className="ring-card card"
      data-depth={depth}
      data-leave={leaving ?? undefined}
      inert={depth > 0}
      aria-label={depth === 0 ? lead.name : undefined}
      style={{ '--c': color } as React.CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => release(true)}
      onPointerCancel={() => release(false)}
    >
      <span className="ring-stamp ring-stamp-yes" aria-hidden>
        Kontaktad
      </span>
      <span className="ring-stamp ring-stamp-no" aria-hidden>
        Senare
      </span>

      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          {lead.signal && <SignalTag type={lead.signal} chip />}
          <h2 className="ring-name display mt-3 text-[28px] leading-[1.06]">{lead.name}</h2>
          {lead.sub && <p className="mt-1.5 truncate text-[13px] text-muted">{lead.sub}</p>}
        </div>
        <Score value={lead.score} large />
      </div>

      <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="micro">Värde</span>
        <span className="text-[17px] text-gold-soft tabular-nums">{lead.value ? formatMoney(lead.value) : '–'}</span>
        {lead.contacted && <span className="text-[12px] text-muted">Kontaktad tidigare</span>}
      </div>

      {lead.quote && (
        <figure className="ring-quote mt-5">
          <figcaption className="micro">Kunden sa{lead.at ? ` · ${lead.at}` : ''}</figcaption>
          <blockquote className="ring-clamp mt-2 text-[15.5px] leading-snug" style={{ '--lines': 4 } as React.CSSProperties}>
            ”{lead.quote}”
          </blockquote>
        </figure>
      )}

      {lead.opener && (
        <div className="mt-5">
          <p className="micro">Öppna med</p>
          <p className="ring-clamp mt-2 text-[14.5px] leading-relaxed text-ink/90" style={{ '--lines': 5 } as React.CSSProperties}>
            {lead.opener}
          </p>
        </div>
      )}

      <div className="mt-auto pt-5">
        {lead.phone ? (
          <a href={`tel:${lead.phone.replace(/[^\d+]/g, '')}`} className="ring-call btn">
            <Icon name="phone" className="size-[18px]" />
            Ring nu
            <span className="font-mono text-[12px] opacity-60">{lead.phone}</span>
          </a>
        ) : (
          <Link href={`/calls/${lead.id}`} className="ring-call btn btn-ghost">
            Inget nummer sparat · Öppna samtalet
          </Link>
        )}
      </div>
    </article>
  )
}
