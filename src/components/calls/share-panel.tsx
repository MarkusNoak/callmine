'use client'

import { useState, useSyncExternalStore } from 'react'

type Target = { id: string; label: string; color: string; icon: string; href?: (text: string, url: string) => string }

// Egna linjeikoner i kanalens färg, inte kanalernas logotyper.
const ICONS = {
  slack: '<path d="M10 3.5L8.5 20.5M15.5 3.5L14 20.5M4.5 9h16M3.5 15h16"/>',
  teams:
    '<circle cx="15.5" cy="6.5" r="2.5"/><path d="M13 11h6a2 2 0 012 2v3a3.5 3.5 0 01-5.5 2.9"/><rect x="3" y="7" width="11" height="11" rx="2.5"/><path d="M6 10.5h5M8.5 10.5V15"/>',
  whatsapp: '<path d="M4 20l1.2-3.8A8 8 0 1112 20a8 8 0 01-3.9-1z"/><path d="M9 8.5c0 3.5 2.5 6 6 6l1-1.5-2-1-1 1a4 4 0 01-2.5-2.5l1-1-1-2z"/>',
  telegram: '<path d="M21 4L3 11l6 2.5M21 4l-3 16-9-6.5M21 4L9 13.5V19l3-3"/>',
  sms: '<path d="M4 6a2 2 0 012-2h12a2 2 0 012 2v9a2 2 0 01-2 2H9l-5 4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7l8 6 8-6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  more: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v6a2 2 0 002 2h10a2 2 0 002-2v-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
}

// Delningslänkar som fungerar utan inloggning eller nycklar: kanalen öppnas med meddelandet ifyllt.
const TARGETS: Target[] = [
  { id: 'slack', label: 'Slack', color: '#f0557f', icon: ICONS.slack },
  {
    id: 'teams',
    label: 'Teams',
    color: '#9aa1ff',
    icon: ICONS.teams,
    href: (t, u) => `https://teams.microsoft.com/share?href=${encodeURIComponent(u)}&msgText=${encodeURIComponent(t)}`,
  },
  { id: 'whatsapp', label: 'WhatsApp', color: '#4ade80', icon: ICONS.whatsapp, href: (t) => `https://wa.me/?text=${encodeURIComponent(t)}` },
  {
    id: 'telegram',
    label: 'Telegram',
    color: '#5ec8ff',
    icon: ICONS.telegram,
    href: (t, u) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
  },
  { id: 'sms', label: 'SMS', color: '#34d399', icon: ICONS.sms, href: (t) => `sms:?&body=${encodeURIComponent(t)}` },
  {
    id: 'mail',
    label: 'E-post',
    color: '#e9d8a6',
    icon: ICONS.mail,
    href: (t) => `mailto:?subject=${encodeURIComponent(t.split('\n')[0])}&body=${encodeURIComponent(t)}`,
  },
  { id: 'copy', label: 'Kopiera', color: '#d4d4d8', icon: ICONS.copy },
  { id: 'more', label: 'Fler appar', color: '#d4d4d8', icon: ICONS.more },
]

/** En ikon i en glasruta, tonad i kanalens färg. Glöder och lyfts när den hålls över. */
function Tile({ color, icon, done }: { color: string; icon: string; done: boolean }) {
  return (
    <span
      className="share-tile relative flex size-11 items-center justify-center rounded-[14px]"
      style={{ '--c': color } as React.CSSProperties}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="relative size-[19px]"
        aria-hidden
        dangerouslySetInnerHTML={{ __html: done ? ICONS.check : icon }}
      />
    </span>
  )
}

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

      <div className="grid grid-cols-4 gap-1 p-5 pt-4">
        {TARGETS.map((t) => {
          const inner = (
            <>
              <Tile color={t.color} icon={t.icon} done={!!state[t.id]} />
              <span className="text-[11.5px] text-muted transition-colors group-hover:text-ink">{state[t.id] || t.label}</span>
            </>
          )
          const cls = 'group flex flex-col items-center gap-2 rounded-2xl py-3 transition-colors hover:bg-white/[0.03]'
          if (t.href)
            return (
              <a key={t.id} href={t.href(full, url)} target="_blank" rel="noreferrer" className={cls} data-share-target={t.id}>
                {inner}
              </a>
            )
          const onClick =
            t.id === 'slack'
              ? slack
              : t.id === 'copy'
                ? () =>
                    navigator.clipboard.writeText(full).then(
                      () => mark('copy', 'Kopierat'),
                      () => mark('copy', 'Gick inte'),
                    )
                : () => {
                    if (navigator.share) navigator.share({ title: text.split('\n')[0], text, url }).catch(() => {})
                    else navigator.clipboard.writeText(full).then(() => mark('more', 'Kopierat'))
                  }
          return (
            <button key={t.id} type="button" onClick={onClick} className={cls} data-share-target={t.id}>
              {inner}
            </button>
          )
        })}
      </div>
    </section>
  )
}
