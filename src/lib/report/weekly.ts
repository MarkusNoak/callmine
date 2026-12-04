import type { AgentRun, CallRow } from '@/types'
import type { AutomationRunRow } from '../data'
import { formatMoney } from '../utils'

const DAY = 86400000
const value = (c: CallRow) => c.deal_value ?? 0
const customer = (c: CallRow) => c.analysis?.customer_name || c.analysis?.company || c.file_name

export interface WeeklyReport {
  label: string
  won: number
  wonCount: number
  found: number
  foundCount: number
  saved: number
  savedCount: number
  automations: number
  pipeline: number
  sellers: { name: string; found: number; won: number; growth: number }[]
  rising: { name: string; growth: number } | null
  deals: { customer: string; seller: string; value: number; status: string }[]
}

/** Veckan som gått: vunnet, hittat, räddat och vem som växer mest. */
export function weeklyReport(calls: CallRow[], runs: AgentRun[], autoRuns: AutomationRunRow[], now = Date.now()): WeeklyReport {
  const start = now - 7 * DAY
  const prev = now - 14 * DAY
  const leads = calls.filter((c) => c.status === 'done' && c.is_lead)
  const inWeek = (iso: string | null | undefined, from = start, to = now) => {
    const t = new Date(iso ?? 0).getTime()
    return t >= from && t < to
  }
  const found = leads.filter((c) => inWeek(c.created_at))
  const won = leads.filter((c) => c.lead_status === 'won' && inWeek(c.lead_status_changed_at ?? c.created_at))
  const savedIds = new Set(
    [...autoRuns.filter((r) => inWeek(r.created_at)).map((r) => r.call_id), ...runs.filter((r) => r.agent === 'churn' && inWeek(r.created_at)).map((r) => r.call_id)].filter(Boolean),
  )
  const saved = leads.filter((c) => savedIds.has(c.id))

  const names = [...new Set(leads.map((c) => c.seller_name).filter(Boolean))] as string[]
  const sellers = names
    .map((name) => {
      const mine = leads.filter((c) => c.seller_name === name)
      const now7 = mine.filter((c) => inWeek(c.created_at)).reduce((s, c) => s + value(c), 0)
      const last7 = mine.filter((c) => inWeek(c.created_at, prev, start)).reduce((s, c) => s + value(c), 0)
      return {
        name,
        found: now7,
        won: mine.filter((c) => c.lead_status === 'won').reduce((s, c) => s + value(c), 0),
        growth: now7 - last7,
      }
    })
    .sort((a, b) => b.found - a.found)
  const rising = [...sellers].sort((a, b) => b.growth - a.growth)[0] ?? null

  const fmt = (t: number) => new Date(t).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', timeZone: 'Europe/Stockholm' })
  return {
    label: `${fmt(start)} – ${fmt(now)}`,
    won: won.reduce((s, c) => s + value(c), 0),
    wonCount: won.length,
    found: found.reduce((s, c) => s + value(c), 0),
    foundCount: found.length,
    saved: saved.reduce((s, c) => s + value(c), 0),
    savedCount: saved.length,
    automations: autoRuns.filter((r) => inWeek(r.created_at)).length + runs.filter((r) => inWeek(r.created_at) && r.status === 'done').length,
    pipeline: leads.filter((c) => c.lead_status === 'new' || c.lead_status === 'contacted').reduce((s, c) => s + value(c), 0),
    sellers,
    rising: rising && rising.growth > 0 ? { name: rising.name, growth: rising.growth } : null,
    deals: [...found]
      .sort((a, b) => value(b) - value(a))
      .slice(0, 5)
      .map((c) => ({
        customer: customer(c),
        seller: c.seller_name ?? '',
        value: value(c),
        status: c.lead_status === 'won' ? 'Vunnen' : c.lead_status === 'contacted' ? 'Kontaktad' : 'Ny',
      })),
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/**
 * Rapporten som mejl. Tabeller och inline-stil, så att den ser likadan ut i
 * Outlook, Gmail och Apple Mail.
 */
export function reportHtml(r: WeeklyReport, link: string) {
  const stat = (label: string, v: string, sub: string, color: string) => `
    <td width="33%" style="padding:18px 16px;background:#17171b;border-radius:14px;vertical-align:top">
      <div style="font:500 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#8a8a93">${label}</div>
      <div style="margin-top:10px;font:400 26px/1.1 -apple-system,Segoe UI,Helvetica,Arial;letter-spacing:-.02em;color:${color}">${v}</div>
      <div style="margin-top:6px;font:400 12px/1.4 -apple-system,Segoe UI,Helvetica,Arial;color:#8a8a93">${sub}</div>
    </td>`
  const max = Math.max(...r.sellers.map((s) => s.found), 1)
  const sellers = r.sellers
    .slice(0, 5)
    .map(
      (s) => `
      <tr>
        <td style="padding:10px 0;font:400 14px -apple-system,Segoe UI,Helvetica,Arial;color:#ededf0;width:34%">${esc(s.name)}</td>
        <td style="padding:10px 12px">
          <div style="height:6px;border-radius:6px;background:#232329"><div style="height:6px;border-radius:6px;width:${Math.round((s.found / max) * 100)}%;background:linear-gradient(90deg,#b9b4ff,#e9d8a6)"></div></div>
        </td>
        <td align="right" style="padding:10px 0;font:400 14px -apple-system,Segoe UI,Helvetica,Arial;color:#ededf0;white-space:nowrap">${formatMoney(s.found)}</td>
      </tr>`,
    )
    .join('')
  const deals = r.deals
    .map(
      (d) => `
      <tr>
        <td style="padding:11px 0;border-top:1px solid #232329;font:400 14px -apple-system,Segoe UI,Helvetica,Arial;color:#ededf0">${esc(d.customer)}<div style="font-size:12px;color:#8a8a93;margin-top:2px">${esc(d.seller)} · ${d.status}</div></td>
        <td align="right" style="padding:11px 0;border-top:1px solid #232329;font:400 14px -apple-system,Segoe UI,Helvetica,Arial;color:#ededf0;white-space:nowrap">${formatMoney(d.value)}</td>
      </tr>`,
    )
    .join('')
  return `<!DOCTYPE html><html lang="sv"><body style="margin:0;background:#0b0b0d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0b0b0d"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#111114;border-radius:22px;border:1px solid #232329">
  <tr><td style="padding:30px 32px 0">
    <div style="font:500 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:#e9d8a6">Callmine · Veckan ${esc(r.label)}</div>
    <div style="margin-top:16px;font:400 15px -apple-system,Segoe UI,Helvetica,Arial;color:#8a8a93">Vunnet i veckan</div>
    <div style="margin-top:6px;font:300 52px/1 -apple-system,Segoe UI,Helvetica,Arial;letter-spacing:-.04em;color:#f7f1df">${formatMoney(r.won)}</div>
    <div style="margin-top:10px;font:400 14px/1.5 -apple-system,Segoe UI,Helvetica,Arial;color:#8a8a93">${r.wonCount} ${r.wonCount === 1 ? 'affär' : 'affärer'} som började som en signal i ett samtal. ${formatMoney(r.pipeline)} ligger kvar i pipelinen.</div>
  </td></tr>
  <tr><td style="padding:24px 24px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="8"><tr>
      ${stat('Hittat', formatMoney(r.found), `${r.foundCount} nya möjligheter`, '#ededf0')}
      ${stat('Räddat', formatMoney(r.saved), `${r.savedCount} affärer som höll på att glida iväg`, '#a3e6c4')}
      ${stat('Automatiskt', String(r.automations), 'steg tagna åt säljarna', '#c9c5ff')}
    </tr></table>
  </td></tr>
  ${
    r.rising
      ? `<tr><td style="padding:22px 32px 0"><div style="padding:16px 18px;border-radius:14px;background:linear-gradient(135deg,rgba(233,216,166,.14),rgba(185,180,255,.08));border:1px solid rgba(233,216,166,.25);font:400 14px/1.5 -apple-system,Segoe UI,Helvetica,Arial;color:#ededf0"><span style="color:#e9d8a6">Växer mest:</span> ${esc(r.rising.name)}, ${formatMoney(r.rising.growth)} mer hittat än veckan innan.</div></td></tr>`
      : ''
  }
  <tr><td style="padding:26px 32px 0">
    <div style="font:500 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#8a8a93">Teamet</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">${sellers}</table>
  </td></tr>
  <tr><td style="padding:24px 32px 0">
    <div style="font:500 10px/1 ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:#8a8a93">Veckans största</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">${deals}</table>
  </td></tr>
  <tr><td style="padding:28px 32px 32px">
    <a href="${esc(link)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#f4ecd2;color:#0b0b0d;font:500 14px -apple-system,Segoe UI,Helvetica,Arial;text-decoration:none">Öppna Callmine</a>
  </td></tr>
</table>
<div style="margin-top:16px;font:400 11px -apple-system,Segoe UI,Helvetica,Arial;color:#55555c">Skickas varje måndag morgon.</div>
</td></tr></table></body></html>`
}

/** En kort version för Slack, när mejl inte är kopplat. */
export function reportText(r: WeeklyReport, link: string) {
  return [
    `*Callmine, veckan ${r.label}*`,
    `Vunnet: ${formatMoney(r.won)} (${r.wonCount} affärer)`,
    `Hittat: ${formatMoney(r.found)} · Räddat: ${formatMoney(r.saved)} · ${r.automations} steg automatiskt`,
    r.rising ? `Växer mest: ${r.rising.name}, +${formatMoney(r.rising.growth)}` : null,
    link,
  ]
    .filter(Boolean)
    .join('\n')
}
