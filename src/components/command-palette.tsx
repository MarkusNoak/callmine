'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { activeRowHref, CHEAT_SHEET, isTyping, moveRow, PAGES, rank, readLeads, type PaletteLead } from '@/lib/shortcuts'
import { formatMoney, SIGNAL_COLORS, SIGNAL_LABELS } from '@/lib/utils'

interface Item {
  id: string
  group: 'Sidor' | 'Leads' | 'Nova'
  label: string
  hint: string
  href?: string
  color?: string
  kbd?: string[]
  run?: () => void
}

// Hur länge g väntar på nästa bokstav.
const CHORD_MS = 1200

/** Nova har en egen panel och nås med ⌘J. Paletten kan även skicka en fråga till henne. */
const novaOpen = () => !!document.querySelector('[data-nova-panel]:not([hidden])')

/** Öppnar Nova med frågan redan ifylld, så att paletten även når henne. */
function askNova(question: string) {
  const open = document.querySelector<HTMLButtonElement>('[data-nova-open]')
  if (!open) return
  if (!novaOpen()) open.click()
  const input = document.querySelector<HTMLInputElement>('[data-nova-input]')
  if (!input) return
  input.value = question
  input.focus()
}

function buildItems(query: string, leads: PaletteLead[], hasNova: boolean): Item[] {
  const q = query.trim()
  const pages = PAGES.map((p) => {
    // Träff i namnet går före träff i beskrivningen.
    const name = rank(q, p.label)
    const hint = rank(q, p.hint)
    return { p, r: name >= 0 ? name : hint >= 0 ? hint + 4 : -1 }
  })
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r)
    .map(
      ({ p }): Item => ({
        id: `p${p.href}`,
        group: 'Sidor',
        label: p.label,
        hint: p.hint,
        href: p.href,
        kbd: ['G', p.key.toUpperCase()],
      }),
    )

  const scored = leads
    .map((l) => {
      const ranks = [rank(q, l.customer), rank(q, l.company ?? ''), rank(q, l.seller ?? '')].filter((r) => r >= 0)
      return { l, r: ranks.length ? Math.min(...ranks) : -1 }
    })
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || b.l.score - a.l.score)
    // Utan sökning visas bara de hetaste, annars blir listan för lång.
    .slice(0, q ? 8 : 5)
    .map(
      ({ l }): Item => ({
        id: `l${l.id}`,
        group: 'Leads',
        label: l.customer,
        hint: [
          l.company && l.company !== l.customer ? l.company : null,
          SIGNAL_LABELS[l.signal ?? ''],
          formatMoney(l.value),
          `${l.score} %`,
        ]
          .filter(Boolean)
          .join(' · '),
        href: `/calls/${l.id}`,
        color: SIGNAL_COLORS[l.signal ?? ''],
      }),
    )

  const nova: Item[] =
    hasNova && q
      ? [{ id: 'nova', group: 'Nova', label: `Fråga Nova: ${q}`, hint: 'Öppnar assistenten', run: () => askNova(q) }]
      : []
  return [...pages, ...scored, ...nova]
}

/**
 * Kommandopaletten och appens tangentbordsgenvägar: ⌘K söker sidor och leads,
 * J/K och Enter går igenom ringlistan, g och en bokstav hoppar till en sida
 * och ? visar fusklappen.
 */
export function CommandPalette() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [help, setHelp] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [leads, setLeads] = useState<PaletteLead[]>([])
  const [hasNova, setHasNova] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const chord = useRef(0)
  const returnTo = useRef<HTMLElement | null>(null)

  const items = open ? buildItems(query, leads, hasNova) : []

  useEffect(() => {
    const show = () => {
      returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      // Leadsen läses när paletten öppnas, så att nya som livelagret lagt till också finns med.
      setLeads(readLeads())
      setHasNova(!!document.querySelector('[data-nova-open]'))
      setQuery('')
      setActive(0)
      setHelp(false)
      setOpen(true)
    }

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        // Före Novas egen lyssnare, annars öppnas båda.
        e.stopImmediatePropagation()
        if (open) setOpen(false)
        else show()
        return
      }
      if (e.key === 'Escape' && (open || help)) {
        setOpen(false)
        setHelp(false)
        return
      }
      if (open || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return

      if (e.key === '?') {
        e.preventDefault()
        setHelp((h) => !h)
        return
      }
      const key = e.key.toLowerCase()
      if (Date.now() - chord.current < CHORD_MS) {
        chord.current = 0
        const page = PAGES.find((p) => p.key === key)
        if (page) {
          e.preventDefault()
          router.push(page.href)
        }
        return
      }
      if (key === 'g') {
        chord.current = Date.now()
        return
      }
      if ((key === 'j' || key === 'k') && moveRow(key === 'j' ? 1 : -1)) {
        e.preventDefault()
        return
      }
      if (e.key === 'Enter') {
        // Enter på en länk eller knapp ska göra det den alltid gör.
        if (e.target instanceof HTMLElement && e.target.closest('a, button')) return
        const href = activeRowHref()
        if (href) {
          e.preventDefault()
          router.push(href)
        }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, help, router])

  useEffect(() => {
    if (open) {
      input.current?.focus()
      return
    }
    // Tillbaka dit man var när paletten stängs.
    returnTo.current?.focus()
    returnTo.current = null
  }, [open])

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const choose = (item: Item | undefined) => {
    if (!item) return
    // Fokus ska stanna där valet leder, inte hoppa tillbaka.
    returnTo.current = null
    setOpen(false)
    if (item.run) item.run()
    else if (item.href) router.push(item.href)
  }

  const onInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) {
      e.preventDefault()
      setActive((a) => (items.length ? (a + 1) % items.length : 0))
    } else if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) {
      e.preventDefault()
      setActive((a) => (items.length ? (a - 1 + items.length) % items.length : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      choose(items[active])
    }
  }

  return (
    <>
      {open && (
        <div className="cmdk-backdrop" onMouseDown={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Kommandopalett"
            className="cmdk glass"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-white/10 px-5">
              <span className="font-mono text-[10.5px] tracking-[0.12em] text-gold-soft uppercase">Gå till</span>
              <input
                ref={input}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActive(0)
                }}
                onKeyDown={onInputKey}
                placeholder="Sök sidor och leads…"
                className="cmdk-input"
                role="combobox"
                aria-expanded="true"
                aria-controls="cmdk-list"
                aria-activedescendant={items[active] ? `cmdk-${items[active].id}` : undefined}
                autoComplete="off"
                spellCheck={false}
              />
              <kbd className="cmdk-kbd">Esc</kbd>
            </div>
            <ul ref={list} id="cmdk-list" role="listbox" aria-label="Träffar" className="cmdk-list">
              {items.map((item, i) => (
                <li key={item.id} role="presentation" className="contents">
                  {(i === 0 || items[i - 1].group !== item.group) && (
                    <p className="micro px-3 pt-3 pb-1.5" aria-hidden>
                      {item.group}
                    </p>
                  )}
                  <div
                    id={`cmdk-${item.id}`}
                    role="option"
                    aria-selected={i === active}
                    className="cmdk-item"
                    onMouseMove={() => i !== active && setActive(i)}
                    onClick={() => choose(item)}
                  >
                    <i
                      className="cmdk-dot"
                      style={item.color ? { background: item.color, boxShadow: `0 0 10px ${item.color}` } : undefined}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] text-ink">{item.label}</span>
                      <span className="block truncate text-[12px] text-muted">{item.hint}</span>
                    </span>
                    {item.kbd && (
                      <span className="flex gap-1" aria-hidden>
                        {item.kbd.map((k) => (
                          <kbd key={k} className="cmdk-kbd">
                            {k}
                          </kbd>
                        ))}
                      </span>
                    )}
                  </div>
                </li>
              ))}
              {items.length === 0 && <li className="px-3 py-6 text-center text-[13px] text-muted">Inga träffar.</li>}
            </ul>
            <div className="flex items-center gap-4 border-t border-white/10 px-5 py-2.5 font-mono text-[10.5px] text-faint">
              <span>
                <kbd className="cmdk-kbd">↑</kbd> <kbd className="cmdk-kbd">↓</kbd> välj
              </span>
              <span>
                <kbd className="cmdk-kbd">Enter</kbd> öppna
              </span>
              <span className="ml-auto">
                <kbd className="cmdk-kbd">?</kbd> alla genvägar
              </span>
            </div>
          </div>
        </div>
      )}

      {help && !open && (
        <div className="cmdk-help glass" role="dialog" aria-label="Kortkommandon">
          <div className="flex items-center justify-between">
            <p className="micro">Kortkommandon</p>
            <button type="button" className="cmdk-kbd" onClick={() => setHelp(false)} aria-label="Stäng">
              Esc
            </button>
          </div>
          <ul className="mt-3 grid gap-1.5">
            {CHEAT_SHEET.map((s) => (
              <li key={s.label} className="flex items-center justify-between gap-6 text-[13px]">
                <span className="text-muted">{s.label}</span>
                <span className="flex gap-1">
                  {s.keys.map((k) => (
                    <kbd key={k} className="cmdk-kbd">
                      {k}
                    </kbd>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
