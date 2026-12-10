'use client'

import { useState } from 'react'

/**
 * Bokningsformuläret på sajten. Skickar till /api/demo-request, som sparar
 * förfrågan och larmar i Slack eller mejl. `kind="revision"` är formuläret för
 * samtalsrevisionen: färre fält och frågan om samtalen spelas in.
 */
export function BookDemo({ kind = 'demo' }: { kind?: 'demo' | 'revision' }) {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle')
  const revision = kind === 'revision'

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setState('sending')
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), kind }
    const res = await fetch('/api/demo-request', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null)
    setState(res?.ok ? 'done' : 'failed')
  }

  if (state === 'done')
    return (
      <div className="card p-8 text-center" role="status">
        <p className="display text-[28px]">Tack, vi hörs inom en arbetsdag.</p>
        <p className="mt-2 text-[14px] text-muted">
          {revision
            ? 'Vi mejlar hur ni skickar samtalen och avtalet om hur de hanteras. Ni behöver inte förbereda något.'
            : 'Ta gärna med ett par inspelade samtal, så kör vi dem live på mötet.'}
        </p>
      </div>
    )

  return (
    <form onSubmit={submit} className="card grid gap-4 p-6 sm:grid-cols-2 sm:p-7">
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
        <input name="sellers" type="number" min={1} className="field mt-1.5" inputMode="numeric" />
      </label>
      {revision ? (
        <label className="block sm:col-span-2">
          <span className="label">Spelar ni in säljsamtalen i dag?</span>
          <select name="recording" className="field mt-1.5" defaultValue="ja">
            <option value="ja">Ja</option>
            <option value="nej">Nej, men vi kan börja</option>
            <option value="vet-inte">Vet inte</option>
          </select>
        </label>
      ) : (
        <label className="block sm:col-span-2">
          <span className="label">Vilket CRM och vilken telefoni har ni?</span>
          <input name="stack" className="field mt-1.5" placeholder="Till exempel HubSpot och Telness" />
        </label>
      )}
      {/* Fälla för robotar: syns inte för människor. */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:col-span-2">
        <button className="btn btn-primary btn-lg" disabled={state === 'sending'}>
          {state === 'sending' ? 'Skickar…' : revision ? 'Boka revisionen' : 'Boka en demo'}
        </button>
        <span className="text-[12.5px] text-faint" role={state === 'failed' ? 'alert' : undefined}>
          {state === 'failed'
            ? 'Det gick inte att skicka. Försök igen om en stund.'
            : revision
              ? 'Svar inom en arbetsdag. Inget köpkrav.'
              : '30 minuter. Vi kör era egna samtal om ni vill.'}
        </span>
      </div>
    </form>
  )
}
