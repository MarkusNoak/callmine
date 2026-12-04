'use client'

import { useState } from 'react'

type Line = { name: string; qty: number; price: number }

const money = (n: number) => `${Math.round(n).toLocaleString('sv-SE')} kr`
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/**
 * Offert direkt från samtalet. Raderna fylls i från det AI:n hörde och går
 * att ändra; offerten skickas som mejl, delas i chatt eller sparas som PDF.
 */
export function QuoteCard({
  callId,
  customer,
  company,
  seller,
  lines: initial,
  basis,
}: {
  callId: string
  customer: string
  company: string | null
  seller: string | null
  lines: Line[]
  basis: string | null
}) {
  const [lines, setLines] = useState<Line[]>(initial.length ? initial : [{ name: 'Tjänst', qty: 1, price: 0 }])
  const [days, setDays] = useState(14)
  const [state, setState] = useState('')
  const [sent, setSent] = useState<{ summary?: string; url?: string | null; error?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  // Tidpunkten låses när kortet ritas, så att giltighetsdatumet inte hoppar.
  const [now] = useState(() => Date.now())
  const total = lines.reduce((s, l) => s + l.qty * l.price, 0)
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const valid = new Date(now + days * 864e5).toLocaleDateString('sv-SE')
  const to = company ?? customer

  const text = [
    `Offert till ${to}`,
    '',
    ...lines.map((l) => `${l.name}: ${l.qty} × ${money(l.price)} = ${money(l.qty * l.price)}`),
    '',
    `Totalt: ${money(total)} exkl. moms`,
    `Giltig till: ${valid}`,
    seller ? `\nVänliga hälsningar,\n${seller}` : '',
  ].join('\n')

  const pdf = () => {
    // Ett rent offertdokument i ett nytt fönster; webbläsarens utskrift sparar det som PDF.
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<!DOCTYPE html><html lang="sv"><head><meta charset="utf-8"><title>Offert ${esc(to)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#111;max-width:720px;margin:48px auto;padding:0 24px}h1{font-weight:500;font-size:32px;letter-spacing:-.02em;margin:0}
.m{color:#666}table{width:100%;border-collapse:collapse;margin:32px 0}td,th{padding:10px 0;border-bottom:1px solid #ddd;text-align:left}th{font-weight:500;color:#666;font-size:12px;text-transform:uppercase;letter-spacing:.08em}
.r{text-align:right}.t td{border:0;font-size:18px;font-weight:500}</style></head><body>
<p class="m">Offert · ${new Date().toLocaleDateString('sv-SE')}</p><h1>${esc(to)}</h1>${company && customer !== company ? `<p class="m">Att: ${esc(customer)}</p>` : ''}
<table><tr><th>Beskrivning</th><th class="r">Antal</th><th class="r">À-pris</th><th class="r">Summa</th></tr>
${lines.map((l) => `<tr><td>${esc(l.name)}</td><td class="r">${l.qty}</td><td class="r">${money(l.price)}</td><td class="r">${money(l.qty * l.price)}</td></tr>`).join('')}
<tr class="t"><td>Totalt exkl. moms</td><td></td><td></td><td class="r">${money(total)}</td></tr></table>
<p class="m">Offerten gäller till ${valid}.</p>${seller ? `<p>Vänliga hälsningar,<br>${esc(seller)}</p>` : ''}
<script>print()</script></body></html>`)
    w.document.close()
  }

  const sign = async () => {
    setBusy(true)
    const res = await fetch(`/api/calls/${callId}/quote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines, validUntil: new Date(Date.now() + days * 864e5).toISOString().slice(0, 10) }),
    }).catch(() => null)
    setSent(res ? await res.json().catch(() => ({ error: 'Gick inte' })) : { error: 'Ingen kontakt med servern' })
    setBusy(false)
  }

  const mark = (label: string) => {
    setState(label)
    setTimeout(() => setState(''), 2400)
  }

  return (
    <section className="card overflow-hidden p-0" data-quote>
      <div className="flex items-center justify-between gap-3 px-6 pt-5">
        <div>
          <p className="micro">Offert</p>
          <p className="mt-1.5 text-[13px] text-muted">Ifylld från samtalet. Ändra och skicka.</p>
        </div>
        <span className="font-mono text-[10.5px] text-faint">Giltig {days} dagar</span>
      </div>

      <div className="mt-4 border-y border-line">
        <div className="grid grid-cols-[1fr_52px_92px] gap-2 px-6 py-2 font-mono text-[10px] tracking-[0.1em] text-faint uppercase">
          <span>Rad</span>
          <span className="text-right">Antal</span>
          <span className="text-right">À-pris</span>
        </div>
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_52px_92px] items-center gap-2 border-t border-line px-6 py-2 text-[13.5px]">
            <input
              value={l.name}
              onChange={(e) => set(i, { name: e.target.value })}
              className="min-w-0 rounded-lg bg-transparent px-1 py-1 outline-none focus:bg-white/[0.05]"
              aria-label="Beskrivning"
            />
            <input
              type="number"
              min={0}
              value={l.qty}
              onChange={(e) => set(i, { qty: Number(e.target.value) })}
              className="rounded-lg bg-transparent px-1 py-1 text-right tabular-nums outline-none focus:bg-white/[0.05]"
              aria-label="Antal"
            />
            <input
              type="number"
              min={0}
              step={100}
              value={l.price}
              onChange={(e) => set(i, { price: Number(e.target.value) })}
              className="rounded-lg bg-transparent px-1 py-1 text-right tabular-nums outline-none focus:bg-white/[0.05]"
              aria-label="À-pris"
            />
          </div>
        ))}
        <div className="flex items-center justify-between border-t border-line px-6 py-2">
          <button type="button" className="text-[12.5px] text-muted hover:text-ink" onClick={() => setLines((ls) => [...ls, { name: '', qty: 1, price: 0 }])}>
            + Lägg till rad
          </button>
          <label className="flex items-center gap-2 text-[12px] text-muted">
            Giltig
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-lg bg-chip px-2 py-1 text-ink outline-none">
              {[7, 14, 30].map((d) => (
                <option key={d} value={d}>
                  {d} dagar
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="flex items-end justify-between gap-4 px-6 pt-4">
        <div>
          <p className="micro">Totalt exkl. moms</p>
          {basis && <p className="mt-1 max-w-[220px] text-[11.5px] leading-snug text-faint">{basis}</p>}
        </div>
        <p className="display glow-text text-[30px] tabular-nums">{money(total)}</p>
      </div>

      {sent && (
        <p className={`mx-6 mt-4 rounded-xl px-3 py-2 text-[12.5px] ${sent.error ? 'bg-bad-soft text-bad' : 'bg-ok-soft text-ok'}`}>
          {sent.error ?? sent.summary}
          {sent.url && (
            <a href={sent.url} target="_blank" rel="noreferrer" className="ml-2 underline">
              Öppna offerten
            </a>
          )}
        </p>
      )}
      <div className="flex flex-wrap gap-2 p-6 pt-5">
        <button type="button" className="btn shadow-[0_0_30px_-6px_rgb(233_216_166/.7)]" onClick={sign} disabled={busy}>
          {busy ? 'Skickar…' : 'Skicka för signering'}
        </button>
        <a
          className="btn btn-ghost"
          href={`mailto:?subject=${encodeURIComponent(`Offert till ${to}`)}&body=${encodeURIComponent(text)}`}
        >
          Mejla
        </a>
        <button type="button" className="btn btn-ghost" onClick={pdf}>
          PDF
        </button>
        <a className="btn btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => navigator.clipboard.writeText(text).then(() => mark('Kopierad'), () => mark('Gick inte'))}
        >
          {state || 'Kopiera'}
        </button>
      </div>
    </section>
  )
}
