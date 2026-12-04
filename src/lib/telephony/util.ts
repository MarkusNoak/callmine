import 'server-only'
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { CallDirection } from './types'

export const str = (v: unknown) => {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

export const num = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN
  return Number.isFinite(n) && n >= 0 ? n : null
}

/** Jämför två hemligheter i konstant tid. */
export function safeEqual(given: string | null | undefined, expected: string) {
  if (!given || !expected) return false
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const hmacHex = (secret: string, data: string) =>
  createHmac('sha256', secret).update(data).digest('hex')

/** Tolkar kroppen som JSON eller formulärdata (46elks och Twilio skickar formulär). */
export function parseBody(rawBody: string, contentType: string | null) {
  const type = (contentType ?? '').toLowerCase()
  const asForm = () => Object.fromEntries(new URLSearchParams(rawBody)) as Record<string, unknown>
  if (type.includes('application/x-www-form-urlencoded')) return asForm()
  try {
    const parsed: unknown = JSON.parse(rawBody)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return rawBody.includes('=') ? asForm() : null
  }
}

/** Tolkar tidpunkter. Tider utan tidszon räknas som UTC. */
export function toIso(v: unknown): string | null {
  const s = str(v)
  if (!s) return null
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2}|GMT|UTC)$/.test(s) || /[a-zA-Z]{3},/.test(s)
  const date = new Date(hasZone ? s : `${s.replace(' ', 'T')}Z`)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function toDirection(v: unknown): CallDirection {
  const s = (str(v) ?? '').toLowerCase()
  if (/^(in|inbound|incoming|inkommande)/.test(s)) return 'inbound'
  if (/^(out|outbound|outgoing|utgående)/.test(s)) return 'outbound'
  return 'unknown'
}

/** Hämtar ett värde med punktnotation, t.ex. "call.recording.url". */
export function pick(obj: unknown, path: string): unknown {
  let cur: unknown = obj
  for (const key of path.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[key]
  }
  return cur
}

export const basicAuth = (user: string, pass: string) =>
  `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`

/** Sant om adressen är https och värden är en av de tillåtna (eller en underdomän). */
export function isHostAllowed(url: string, hosts: string[]) {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:') return false
    return hosts.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`))
  } catch {
    return false
  }
}

/** Våra egna nummer, kommaseparerade, för att avgöra riktning. */
export const ownNumbers = (env: string | undefined) =>
  (env ?? '')
    .split(',')
    .map((n) => n.replace(/[\s-]/g, ''))
    .filter(Boolean)
