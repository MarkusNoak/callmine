'use client'

import { useState } from 'react'
import { CopyButton } from '@/components/ui/copy-button'

/**
 * Delningslänken: en läsbar kopia av rapporten utan inloggning, till exempel
 * för kundens vd. Länken går att stänga, och en ny länk ersätter den gamla.
 */
export function ShareLink({ auditId, initialToken, origin }: { auditId: string; initialToken: string | null; origin: string }) {
  const [token, setToken] = useState(initialToken)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const url = token ? `${origin}/r/${token}` : null

  async function call(method: 'POST' | 'DELETE') {
    setBusy(true)
    setError(null)
    const res = await fetch(`/api/audits/${auditId}/share`, { method }).catch(() => null)
    const body = (await res?.json().catch(() => null)) as { token?: string | null; error?: string } | null
    setBusy(false)
    if (!res?.ok) {
      setError(body?.error ?? 'Ingen kontakt med servern.')
      return
    }
    setToken(body?.token ?? null)
  }

  return (
    <section className="card-quiet card-pad no-print" aria-label="Dela rapporten">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="h-card">Dela rapporten</p>
          <p className="mt-1 max-w-xl text-[13px] text-muted">
            En länk som visar rapporten utan inloggning, till exempel för vd:n. Den som har länken kan läsa, inget annat.
          </p>
        </div>
        {!url && (
          <button type="button" className="btn" disabled={busy} onClick={() => void call('POST')}>
            {busy ? 'Skapar…' : 'Skapa delningslänk'}
          </button>
        )}
      </div>
      {url && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input
            readOnly
            value={url}
            aria-label="Delningslänk"
            className="audit-link min-w-0 flex-1"
            onFocus={(e) => e.currentTarget.select()}
          />
          <CopyButton text={url} label="Kopiera länken" className="btn" />
          <a href={url} target="_blank" rel="noreferrer" className="btn btn-ghost">
            Öppna
          </a>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void call('DELETE')}>
            Sluta dela
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[13px] text-bad">
          {error}
        </p>
      )}
    </section>
  )
}
