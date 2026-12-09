/**
 * Tangentbordsgenvägar för hela appen: sidorna man kan hoppa till, hur
 * sökningen rangordnar träffar och hur J/K flyttar markeringen i ringlistan.
 * Allt här körs i webbläsaren, från kommandopaletten.
 */

export interface PageLink {
  href: string
  label: string
  hint: string
  /** Bokstaven efter g, t.ex. g r för Ringlista. */
  key: string
}

export const PAGES: PageLink[] = [
  { href: '/', label: 'Översikt', hint: 'Dagens tal och flödet', key: 'o' },
  { href: '/ringlista', label: 'Ringlista', hint: 'Leads att ringa, bäst först', key: 'r' },
  { href: '/prospektering', label: 'Prospektering', hint: 'Nya bolag som liknar kunderna', key: 'p' },
  { href: '/resultat', label: 'Resultat', hint: 'Vunnet och förlorat', key: 'e' },
  { href: '/coach', label: 'Coach', hint: 'Röst och samtalsteknik per säljare', key: 'c' },
  { href: '/agenter', label: 'Agenter', hint: 'Vad agenterna gjort', key: 'a' },
  { href: '/automationer', label: 'Automationer', hint: 'Regler och luckor', key: 'u' },
  { href: '/kunder', label: 'Kunder', hint: 'Varje kund över tid, alla samtal', key: 'n' },
  { href: '/veckans-affar', label: 'Veckans affär', hint: 'Delbart kort för Slack och LinkedIn', key: 'f' },
  { href: '/integrationer', label: 'Integrationer', hint: 'CRM, telefoni och Slack', key: 'i' },
  { href: '/profil', label: 'Verksamhetsprofil', hint: 'Produkter, priser och tonläge', key: 'v' },
  { href: '/integritet', label: 'Integritet', hint: 'Gallring, radering och avtalsmallar', key: 'l' },
  { href: '/kom-igang', label: 'Kom igång', hint: 'Stegen till första affären', key: 'k' },
  { href: '/tv', label: 'TV-läge', hint: 'Helskärm för säljgolvet', key: 't' },
  { href: '/rapport', label: 'Rapport', hint: 'Sammanställning att dela', key: 'd' },
]

/** Genvägarna som fusklappen visar. */
export const CHEAT_SHEET: { keys: string[]; label: string }[] = [
  { keys: ['⌘ / Ctrl', 'K'], label: 'Öppna kommandopaletten' },
  { keys: ['J'], label: 'Nästa lead i listan' },
  { keys: ['K'], label: 'Föregående lead i listan' },
  { keys: ['Enter'], label: 'Öppna markerat lead' },
  ...PAGES.map((p) => ({ keys: ['G', p.key.toUpperCase()], label: p.label })),
  { keys: ['?'], label: 'Visa eller dölj genvägarna' },
  { keys: ['Esc'], label: 'Stäng' },
]

/** Lead i den form layouten lägger i #nova-data i exempelläget. */
export interface PaletteLead {
  id: string
  customer: string
  company: string | null
  seller: string | null
  value: number
  score: number
  signal: string | null
}

/** Läser leadsen som layouten renderat i sidan. Utanför exempelläget finns inga. */
export function readLeads(): PaletteLead[] {
  const node = document.getElementById('nova-data')
  if (!node?.textContent) return []
  try {
    const list = JSON.parse(node.textContent) as PaletteLead[]
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

/** Skriver man i ett fält ska bokstäverna hamna där, inte bli genvägar. */
export function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

// Små bokstäver utan accenter, så att "oversikt" hittar Översikt.
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/**
 * Hur väl en text matchar sökningen. Lägre är bättre, -1 är ingen träff.
 * Början av texten slår början av ett ord, som slår var som helst.
 */
export function rank(query: string, text: string) {
  const q = fold(query.trim())
  if (!q) return 0
  const t = fold(text)
  if (t.startsWith(q)) return 0
  if (t.includes(` ${q}`)) return 1
  if (t.includes(q)) return 2
  // Bokstäverna i ordning med luckor, t.ex. "rngl" för Ringlista.
  let i = 0
  for (const ch of t) if (ch === q[i]) i++
  return i === q.length ? 3 : -1
}

const ROW = '[data-lead-row]'
const ACTIVE = 'data-kb-active'

/** Flyttar markeringen i ringlistan ett steg. Returnerar false om sidan saknar lista. */
export function moveRow(delta: number) {
  const rows = Array.from(document.querySelectorAll<HTMLElement>(ROW))
  if (!rows.length) return false
  const current = rows.findIndex((r) => r.hasAttribute(ACTIVE))
  // Första trycket markerar första raden, oavsett riktning.
  const next = current < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, current + delta))
  rows.forEach((r) => r.removeAttribute(ACTIVE))
  rows[next].setAttribute(ACTIVE, '')
  rows[next].scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  return true
}

/** Adressen till den markerade raden, om någon är markerad. */
export function activeRowHref() {
  return document.querySelector<HTMLElement>(`${ROW}[${ACTIVE}]`)?.dataset.leadHref ?? null
}
