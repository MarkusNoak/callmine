'use client'

import { useState } from 'react'

/** Bokningsformuläret. Skickar till /api/demo-request, som larmar i Slack eller mejl. */
export function BookDemo() {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle')

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setState('sending')
    const body = Object.fromEntries(new FormData(e.currentTarget))
    const res = await fetch('/api/demo-request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null)
    setState(res?.ok ? 'done' : 'failed')
  }

  if (state === 'done')
    return (
      <div className="card card-glow p-8 text-center">
        <p className="display text-[28px]">Tack, vi hörs inom en arbetsdag.</p>
        <p className="mt-2 text-[14px] text-muted">Ta gärna med ett par inspelade samtal, så kör vi dem live på mötet.</p>
      </div>
    )

  return (
    <form onSubmit={submit} className="card grid gap-4 p-7 sm:grid-cols-2">
      <label className="block">
        <span className="label">Namn</span>
        <input name="name" required className="field mt-1.5" autoComplete="name" />
      </label>
      <label className="block">
        <span className="label">Företag</span>
        <input name="company" required className="field mt-1.5" autoComplete="organization" />
      </label>
      <label className="block">
        <span className="label">Jobbmejl</span>
        <input name="email" type="email" required className="field mt-1.5" autoComplete="email" />
      </label>
      <label className="block">
        <span className="label">Antal säljare</span>
        <input name="sellers" type="number" min={1} className="field mt-1.5" />
      </label>
      <label className="block sm:col-span-2">
        <span className="label">Vilket CRM och vilken telefoni har ni?</span>
        <input name="stack" className="field mt-1.5" placeholder="Till exempel HubSpot och Telness" />
      </label>
      {/* Fälla för robotar: syns inte för människor. */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button className="btn" disabled={state === 'sending'}>
          {state === 'sending' ? 'Skickar…' : 'Boka en demo'}
        </button>
        <span className="text-[12.5px] text-faint">
          {state === 'failed' ? 'Det gick inte att skicka. Försök igen om en stund.' : '30 minuter. Vi kör era egna samtal om ni vill.'}
        </span>
      </div>
    </form>
  )
}
