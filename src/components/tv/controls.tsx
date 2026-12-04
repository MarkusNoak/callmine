'use client'

import Link from 'next/link'
import { useSyncExternalStore } from 'react'

const subscribe = (cb: () => void) => {
  document.addEventListener('fullscreenchange', cb)
  return () => document.removeEventListener('fullscreenchange', cb)
}

/** Helskärm och väg tillbaka. Små och dämpade, de ska inte synas från golvet. */
export function TvControls() {
  const full = useSyncExternalStore(
    subscribe,
    () => !!document.fullscreenElement,
    () => false,
  )
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.().catch(() => {})
  }
  return (
    <div className="tv-controls">
      <button type="button" onClick={toggle} className="btn btn-ghost">
        {full ? 'Lämna helskärm' : 'Helskärm'}
      </button>
      <Link
        href="/"
        className="btn btn-ghost"
        onClick={() => {
          // Helskärmen ska inte följa med tillbaka till appen.
          if (document.fullscreenElement) void document.exitFullscreen()
        }}
      >
        Avsluta
      </Link>
    </div>
  )
}
