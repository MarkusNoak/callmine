'use client'

import { useState, useSyncExternalStore } from 'react'

type Target = { id: string; label: string; color: string; glyph: string; href?: (text: string, url: string) => string }

// Delningslänkar som fungerar utan inloggning eller nycklar: kanalen öppnas med meddelandet ifyllt.
const TARGETS: Target[] = [
  { id: 'slack', label: 'Slack', color: '#e01e5a', glyph: '#' },
  {
    id: 'teams',
    label: 'Teams',
    color: '#7b83eb',
    glyph: 'T',
    href: (t, u) => `https://teams.microsoft.com/share?href=${encodeURIComponent(u)}&msgText=${encodeURIComponent(t)}`,
  },
  { id: 'whatsapp', label: 'WhatsApp', color: '#25d366', glyph: 'W', href: (t) => `https://wa.me/?text=${encodeURIComponent(t)}` },
  {
    id: 'telegram',
    label: 'Telegram',
    color: '#2aabee',
    glyph: 'T',
    href: (t, u) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
  },
  { id: 'sms', label: 'SMS', color: '#34d399', glyph: '✉', href: (t) => `sms:?&body=${encodeURIComponent(t)}` },
  {
    id: 'mail',
    label: 'E-post',
    color: '#e9d8a6',
    glyph: '@',
    href: (t) => `mailto:?subject=${encodeURIComponent(t.split('\n')[0])}&body=${encodeURIComponent(t)}`,
  },
]

/**
 * Dela en möjlighet till vilken chatt som helst. Meddelandet byggs av det
 * kunden sa, värdet och nästa steg, och kan redigeras innan det skickas.
 */
export function SharePanel({ callId, message, path }: { callId: string; message: string; path: string }) {
  const [text, setText] = useState(message)
  const [state, setState] = useState<Record<string, string>>({})
  // Hela adressen sätts efter laddning, så att servern och webbläsaren ritar samma sak först.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  )
  const url = `${origin}${path}`
  const full = `${text}\n${url}`
  const mark = (id: string, label: string) => {
    setState((s) => ({ ...s, [id]: label }))
    setTimeout(() => setState((s) => ({ ...s, [id]: '' })), 2400)
  }

  const slack = async () => {
    const res = await fetch(`/api/calls/${callId}/share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: full }),
    }).catch(() => null)
    if (res?.ok) return mark('slack', 'Skickat')
    // Ingen webhook kopplad: kopiera och öppna Slack, så räcker det att klistra in.
    await navigator.clipboard.writeText(full).catch(() => {})
    mark('slack', 'Kopierat, klistra in')
    window.open('slack://open', '_self')
  }

  return (
    <section className="card card-glow overflow-hidden p-0" data-share>
      <div className="flex items-center justify-between gap-3 px-6 pt-5">
        <div>
          <p className="micro">Dela möjligheten</p>
          <p className="mt-1.5 text-[13px] text-muted">Till säljaren, chefen eller teamets kanal. Ett klick.</p>
        </div>
        <span className="relative flex size-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-gold/60" />
          <span className="relative size-2 rounded-full bg-gold-soft" />
        </span>
      </div>

      {/* Förhandsvisning som en chattbubbla. Texten går att ändra. */}
      <div className="px-6 pt-4">
        <div className="relative rounded-[20px] rounded-bl-md bg-white/[0.05] p-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/.08)]">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={6}
            className="block w-full resize-none bg-transparent text-[13.5px] leading-relaxed text-ink outline-none"
            aria-label="Meddelande"
            data-share-text
          />
          <p className="mt-2 truncate font-mono text-[11px] text-violet">{url}</p>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 p-6 pt-4">
        {TARGETS.map((t) => {
          const inner = (
            <>
              <span
                className="flex size-9 items-center justify-center rounded-xl text-[15px] font-medium text-paper transition-transform group-hover:-translate-y-0.5"
                style={{ background: t.color, boxShadow: `0 8px 24px -8px ${t.color}` }}
              >
                {t.glyph}
              </span>
              <span className="text-[11.5px] text-muted group-hover:text-ink">{state[t.id] || t.label}</span>
            </>
          )
          const cls = 'group flex flex-col items-center gap-1.5 rounded-2xl py-2.5 transition-colors hover:bg-white/[0.05]'
          return t.href ? (
            <a key={t.id} href={t.href(full, url)} target="_blank" rel="noreferrer" className={cls} data-share-target={t.id}>
              {inner}
            </a>
          ) : (
            <button key={t.id} type="button" onClick={slack} className={cls} data-share-target={t.id}>
              {inner}
            </button>
          )
        })}
        <button
          type="button"
          className="group flex flex-col items-center gap-1.5 rounded-2xl py-2.5 transition-colors hover:bg-white/[0.05]"
          data-share-target="copy"
          onClick={() =>
            navigator.clipboard.writeText(full).then(
              () => mark('copy', 'Kopierat'),
              () => mark('copy', 'Gick inte'),
            )
          }
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-white/10 text-[15px] text-ink">⧉</span>
          <span className="text-[11.5px] text-muted group-hover:text-ink">{state.copy || 'Kopiera'}</span>
        </button>
        <button
          type="button"
          className="group flex flex-col items-center gap-1.5 rounded-2xl py-2.5 transition-colors hover:bg-white/[0.05]"
          data-share-target="more"
          onClick={() => {
            if (navigator.share) navigator.share({ title: text.split('\n')[0], text, url }).catch(() => {})
            else navigator.clipboard.writeText(full).then(() => mark('more', 'Kopierat'))
          }}
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-white/10 text-[15px] text-ink">↗</span>
          <span className="text-[11.5px] text-muted group-hover:text-ink">{state.more || 'Fler appar'}</span>
        </button>
      </div>
    </section>
  )
}
