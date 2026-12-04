'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Score } from '@/components/ui/score'
import { RELATION_LABELS, type Prospect } from '@/lib/prospect/engine'
import { undo } from '@/lib/undo'

const SOURCE: Record<Prospect['source'], { label: string; color: string }> = {
  referral: { label: 'Tips från samtal', color: '#34d399' },
  lookalike: { label: 'Liknar era kunder', color: '#b9b4ff' },
  manual: { label: 'Inlagt', color: '#e9d8a6' },
}

/** Ett bolag att kontakta: varför, vem som pekade ut det och ett första mejl att skicka. */
export function ProspectCard({ p, locked }: { p: Prospect; locked: boolean }) {
  const [text, setText] = useState(p.opener)
  const [status, setStatus] = useState(p.status)
  const [copied, setCopied] = useState(false)
  const src = SOURCE[p.source]
  const save = (next: Partial<Prospect> & { optOut?: boolean }) =>
    locked
      ? Promise.resolve()
      : fetch(`/api/prospects/${p.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...p, opener: text, ...next }),
        })

  if (status === 'dismissed') return null
  return (
    <article
      className="card card-glow agent-card relative flex flex-col overflow-hidden p-0"
      style={{ '--accent': src.color, '--on': status === 'new' ? 1 : 0.4 } as React.CSSProperties}
      data-prospect
    >
      <span className="agent-aura pointer-events-none absolute -top-24 -right-20 size-64 rounded-full blur-3xl" aria-hidden />
      <div className="relative flex items-start gap-4 px-6 pt-5">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] tracking-[0.08em] uppercase">
            <span style={{ color: src.color }}>{src.label}</span>
            {p.relation && <span className="text-faint">· {RELATION_LABELS[p.relation] ?? p.relation}</span>}
            {!p.relation && p.industry && <span className="text-faint">· {p.industry}</span>}
          </p>
          <h3 className="mt-2 text-[18px] leading-snug tracking-[-0.015em]">{p.company}</h3>
          <p className="mt-1 text-[13px] text-muted">{p.why}</p>
        </div>
        <Score value={p.fit} />
      </div>

      {p.quote && (
        <figure className="relative mx-6 mt-4 border-l border-white/15 pl-3">
          <blockquote className="text-[13.5px] leading-relaxed text-ink/90">”{p.quote}”</blockquote>
          {p.fromCustomer && (
            <figcaption className="mt-1 text-[12px] text-faint">
              {p.fromCallId ? (
                <Link href={`/calls/${p.fromCallId}`} className="hover:text-ink">
                  {p.fromCustomer} i ett samtal
                </Link>
              ) : (
                p.fromCustomer
              )}
            </figcaption>
          )}
        </figure>
      )}

      <div className="relative mx-6 mt-4 rounded-2xl bg-white/[0.04] p-3.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/.07)]">
        <p className="font-mono text-[10px] tracking-[0.1em] text-faint uppercase">Första kontakten</p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          className="mt-1.5 block w-full resize-none bg-transparent text-[13px] leading-relaxed text-ink outline-none"
          aria-label={`Första mejlet till ${p.company}`}
          data-prospect-text
        />
      </div>

      <div className="relative mt-auto flex items-center gap-2 px-6 pt-4 pb-5">
        <a
          className="btn"
          href={`mailto:?subject=${encodeURIComponent(`${p.company} och telefonin`)}&body=${encodeURIComponent(text)}`}
        >
          Mejla
        </a>
        <button
          type="button"
          className="btn btn-ghost"
          data-prospect-copy
          onClick={() =>
            navigator.clipboard.writeText(text).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1800)
            })
          }
        >
          {copied ? 'Kopierat' : 'Kopiera'}
        </button>
        <button
          type="button"
          className={status === 'contacted' ? 'btn btn-ghost text-ok' : 'btn btn-ghost'}
          disabled={status === 'contacted'}
          data-prospect-status="contacted"
          onClick={() => {
            setStatus('contacted')
            undo(`Markerat som kontaktat · ${p.company}`, () => save({ status: 'contacted' }), { onUndo: () => setStatus('new') })
          }}
        >
          Kontaktad
        </button>
        <button
          type="button"
          className="ml-auto text-[12px] text-faint hover:text-ink"
          data-prospect-status="dismissed"
          onClick={() => {
            setStatus('dismissed')
            undo(`Inte aktuell · ${p.company}`, () => save({ status: 'dismissed' }), { onUndo: () => setStatus('new') })
          }}
        >
          Inte aktuell
        </button>
      </div>
    </article>
  )
}
