'use client'

import { useRouter } from 'next/navigation'
import { useId, useState } from 'react'
import { CONFIRM_WORD, confirms } from '@/lib/privacy-options'

/**
 * Radering med ett bekräftelsesteg: först en lugn knapp, sedan ett fält där
 * man skriver kundens namn eller RADERA. Används för en kund och för ett samtal.
 */
export function DeleteConfirm({
  endpoint,
  name,
  label,
  consequence,
  redirectTo,
}: {
  /** API:t som tar emot DELETE med { confirm }. */
  endpoint: string
  /** Kundens namn, som också bekräftar. Utan namn gäller bara RADERA. */
  name?: string | null
  label: string
  /** Vad som försvinner, i en mening. */
  consequence: string
  redirectTo: string
}) {
  const router = useRouter()
  const fieldId = useId()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const ready = confirms(typed, name)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setMessage(null)
    const res = await fetch(endpoint, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm: typed }),
    }).catch(() => null)
    const body = (await res?.json().catch(() => null)) as { demo?: boolean; error?: string } | null
    setBusy(false)
    if (!res?.ok) {
      setMessage(body?.error ?? 'Det gick inte att radera. Försök igen.')
      return
    }
    if (body?.demo) {
      setMessage('Exempelläget raderar inget. I skarpt läge hade allt tagits bort nu.')
      return
    }
    router.push(redirectTo)
    router.refresh()
  }

  if (!open) {
    return (
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)}>
        {label}
      </button>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-[13.5px] leading-relaxed text-muted">{consequence} Det går inte att ångra.</p>
      <label htmlFor={fieldId} className="block text-[13px] text-muted">
        Skriv {name ? (
          <>
            <span className="text-ink">{name}</span> eller{' '}
          </>
        ) : null}
        <span className="font-mono text-ink">{CONFIRM_WORD}</span> för att bekräfta
      </label>
      <input
        id={fieldId}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        className="field w-full max-w-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn btn-ghost text-bad" disabled={!ready || busy}>
          {busy ? 'Raderar…' : label}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => {
            setOpen(false)
            setTyped('')
            setMessage(null)
          }}
        >
          Avbryt
        </button>
      </div>
      {message && (
        <p role="status" className="text-[13px] text-muted">
          {message}
        </p>
      )}
    </form>
  )
}
