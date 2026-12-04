import 'server-only'

/**
 * Google Workspace via REST, med ett refresh token per organisation.
 * Nycklarna ligger i miljövariabler: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
 * och GOOGLE_REFRESH_TOKEN (med behörighet för Gmail läsning och Kalender).
 */
export const isGoogleConfigured = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN)

let cached: { token: string; expires: number } | null = null

async function accessToken() {
  if (cached && cached.expires > Date.now() + 60_000) return cached.token
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type: 'refresh_token',
    }),
  })
  if (!res.ok) throw new Error(`Google-inloggningen svarade ${res.status}`)
  const data = (await res.json()) as { access_token: string; expires_in: number }
  cached = { token: data.access_token, expires: Date.now() + data.expires_in * 1000 }
  return cached.token
}

async function google<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json', ...init.headers },
  })
  if (!res.ok) throw new Error(`Google svarade ${res.status}`)
  return res.json() as Promise<T>
}

export interface MailMessage {
  id: string
  threadId: string
  from: string
  subject: string
  date: string
  text: string
}

const header = (headers: { name: string; value: string }[], name: string) =>
  headers.find((h) => h.name.toLowerCase() === name)?.value ?? ''

/** Läser brödtexten ur ett Gmail-meddelande, helst som ren text. */
function bodyText(part: { mimeType?: string; body?: { data?: string }; parts?: unknown[] }): string {
  if (part.mimeType === 'text/plain' && part.body?.data) return Buffer.from(part.body.data, 'base64url').toString('utf8')
  for (const p of (part.parts ?? []) as (typeof part)[]) {
    const t = bodyText(p)
    if (t) return t
  }
  return ''
}

/** Senaste inkommande mejl i inkorgen för en användare (standard: kontot som är kopplat). */
export async function recentMail(opts: { user?: string; query?: string; max?: number } = {}): Promise<MailMessage[]> {
  const user = encodeURIComponent(opts.user ?? 'me')
  const q = encodeURIComponent(opts.query ?? 'in:inbox newer_than:1d -category:promotions -category:social')
  const list = await google<{ messages?: { id: string }[] }>(
    `https://gmail.googleapis.com/gmail/v1/users/${user}/messages?q=${q}&maxResults=${opts.max ?? 20}`,
  )
  return Promise.all(
    (list.messages ?? []).map(async ({ id }) => {
      const m = await google<{ id: string; threadId: string; payload: { headers: { name: string; value: string }[] } & Parameters<typeof bodyText>[0] }>(
        `https://gmail.googleapis.com/gmail/v1/users/${user}/messages/${id}?format=full`,
      )
      return {
        id: m.id,
        threadId: m.threadId,
        from: header(m.payload.headers, 'from'),
        subject: header(m.payload.headers, 'subject'),
        date: header(m.payload.headers, 'date'),
        text: bodyText(m.payload).slice(0, 8000),
      }
    }),
  )
}

/** Lediga tider i kalendern de kommande arbetsdagarna, 30 eller 45 minuter långa. */
export async function freeSlots(calendar: string, opts: { days?: number; minutes?: number; count?: number } = {}) {
  const minutes = opts.minutes ?? 30
  const from = new Date()
  const to = new Date(Date.now() + (opts.days ?? 5) * 864e5)
  const fb = await google<{ calendars: Record<string, { busy: { start: string; end: string }[] }> }>(
    'https://www.googleapis.com/calendar/v3/freeBusy',
    { method: 'POST', body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), timeZone: 'Europe/Stockholm', items: [{ id: calendar }] }) },
  )
  const busy = (fb.calendars[calendar]?.busy ?? []).map((b) => [Date.parse(b.start), Date.parse(b.end)])
  const slots: string[] = []
  // Halvtimmar mellan 09 och 16 svensk tid, vardagar, minst två timmar fram.
  for (let t = Math.ceil((Date.now() + 2 * 36e5) / 18e5) * 18e5; t < to.getTime() && slots.length < (opts.count ?? 3); t += 18e5) {
    const d = new Date(t)
    const local = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: 'numeric', weekday: 'short', hour12: false }).formatToParts(d)
    const hour = Number(local.find((p) => p.type === 'hour')?.value)
    const day = local.find((p) => p.type === 'weekday')?.value ?? ''
    if (['lör', 'sön'].some((x) => day.startsWith(x)) || hour < 9 || hour >= 16) continue
    const end = t + minutes * 6e4
    if (busy.some(([s, e]) => t < e && end > s)) continue
    slots.push(d.toISOString())
  }
  return slots
}

/** Bokar ett möte och bjuder in kunden. */
export async function createEvent(calendar: string, ev: { start: string; minutes: number; title: string; description: string; attendees: string[] }) {
  const end = new Date(Date.parse(ev.start) + ev.minutes * 6e4).toISOString()
  return google<{ id: string; htmlLink: string }>(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar)}/events?sendUpdates=all`,
    {
      method: 'POST',
      body: JSON.stringify({
        summary: ev.title,
        description: ev.description,
        start: { dateTime: ev.start, timeZone: 'Europe/Stockholm' },
        end: { dateTime: end, timeZone: 'Europe/Stockholm' },
        attendees: ev.attendees.map((email) => ({ email })),
      }),
    },
  )
}
