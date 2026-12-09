import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { findLegalDoc, readLegalDoc } from '@/lib/legal-docs'

export const metadata = { title: 'Dokument · Callmine' }

/** En av mallarna i docs/juridik/, som text. Kopiera in den i ert eget dokument. */
export default async function LegalDocPage({ params }: PageProps<'/integritet/dokument/[slug]'>) {
  await connection()
  const { slug } = await params
  const doc = findLegalDoc(slug)
  if (!doc) notFound()
  const text = await readLegalDoc(doc.slug)

  return (
    <div className="page-stack">
      <Link href="/integritet" className="text-[13px] text-muted hover:text-ink">
        ← Integritet
      </Link>
      <article className="card card-pad card-pad-lg">
        <p className="micro">Mall</p>
        <h1 className="h-section mt-3">{doc.title}</h1>
        <pre className="mt-6 font-sans text-[14px] leading-relaxed whitespace-pre-wrap text-ink/90">{text}</pre>
      </article>
    </div>
  )
}
