import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

/** Mallarna i docs/juridik/, som visas under /integritet/dokument/<slug>. */
export const LEGAL_DOCS = [
  { slug: 'pub-avtal', title: 'Personuppgiftsbiträdesavtal', hint: 'Mall mellan er och Callmine, enligt artikel 28' },
  { slug: 'information-till-uppringda', title: 'Information till uppringda', hint: 'Texter till växeln, webben och utgående samtal' },
  { slug: 'gallring', title: 'Gallring och radering', hint: 'Vad som sparas, hur länge och hur det tas bort' },
] as const

export type LegalSlug = (typeof LEGAL_DOCS)[number]['slug']

export function findLegalDoc(slug: string) {
  return LEGAL_DOCS.find((d) => d.slug === slug) ?? null
}

/** Dokumentets text. Bara kända namn, så att ingen annan fil kan läsas. */
export async function readLegalDoc(slug: LegalSlug) {
  return readFile(path.join(process.cwd(), 'docs', 'juridik', `${slug}.md`), 'utf8')
}
