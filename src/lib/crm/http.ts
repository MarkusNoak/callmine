import 'server-only'

/** Delad fetch-hjälpare för adaptrarna: JSON in och ut, tydligt fel vid icke-2xx. */
export function jsonClient(vendor: string, base: string, headers: Record<string, string>) {
  return async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = /^https?:\/\//.test(path) ? path : `${base}${path}`
    const res = await fetch(url, {
      ...init,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...headers,
        ...(init.headers as Record<string, string> | undefined),
      },
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(`${vendor} svarade ${res.status}: ${text.slice(0, 300)}`)
    }
    if (res.status === 204) return undefined as T
    const text = await res.text()
    return (text ? JSON.parse(text) : undefined) as T
  }
}

/** Delar upp ett namn i för- och efternamn. */
export function splitName(name: string | null | undefined): { first: string; last: string } {
  const [first, ...rest] = (name ?? 'Okänd kund').trim().split(/\s+/)
  return { first: first || 'Okänd', last: rest.join(' ') }
}

/** Plockar ut id ur en ref som "deal:123". */
export function refId(ref: string | undefined, kind: string): string | null {
  if (!ref) return null
  const [k, ...id] = ref.split(':')
  return k === kind && id.length ? id.join(':') : null
}

/** Summerar offertrader till ett totalbelopp. */
export function quoteTotal(lines: { qty: number; price: number }[]): number {
  return lines.reduce((sum, l) => sum + l.qty * l.price, 0)
}

/** Dagens datum plus n dagar, som YYYY-MM-DD. */
export function daysFromNow(n: number): string {
  return new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)
}
