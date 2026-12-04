'use client'

import { useState } from 'react'
import type { Prospect } from '@/lib/prospect/engine'
import { ProspectCard } from './prospect-card'

/** Lägg till ett bolag för hand. Callmine skriver det första mejlet utifrån vad kunderna sagt. */
export function AddProspect({ locked }: { locked: boolean }) {
  const [added, setAdded] = useState<Prospect[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <div>
      <form
        className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end"
        data-add-prospect
        onSubmit={async (e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          setBusy(true)
          setError('')
          const res = await fetch('/api/prospects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(form)),
          }).catch(() => null)
          setBusy(false)
          if (!res?.ok) return setError('Gick inte att lägga till. Försök igen.')
          const { prospect } = (await res.json()) as { prospect: Prospect }
          setAdded((xs) => [{ ...prospect, relation: null, quote: null, fromCallId: null, fromCustomer: null, seller: null }, ...xs])
          e.currentTarget?.reset()
        }}
      >
        <label className="flex-1">
          <span className="micro">Bolag</span>
          <input name="company" required placeholder="T.ex. Ekholm Elservice" className="field mt-2" />
        </label>
        <label className="sm:w-44">
          <span className="micro">Bransch</span>
          <input name="industry" placeholder="El" className="field mt-2" />
        </label>
        <label className="flex-[1.4]">
          <span className="micro">Vad vet du?</span>
          <input name="note" placeholder="Växer, öppnar nytt kontor i vår" className="field mt-2" />
        </label>
        <button className="btn" disabled={busy}>
          {busy ? 'Skriver…' : 'Skriv första mejlet'}
        </button>
      </form>
      {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
      {added.length > 0 && (
        <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {added.map((p) => (
            <ProspectCard key={p.id} p={p} locked={locked} />
          ))}
        </div>
      )}
    </div>
  )
}
