import Link from 'next/link'
import { connection } from 'next/server'
import { RetentionForm } from '@/components/privacy/retention-form'
import { EmptyState } from '@/components/ui/empty-state'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { isDemo, isReady } from '@/lib/data'
import { LEGAL_DOCS } from '@/lib/legal-docs'
import { loadPrivacy } from '@/lib/privacy'
import { PRIVACY_ACTION_LABELS, retentionLabel } from '@/lib/privacy-options'
import { formatDate } from '@/lib/utils'

export const metadata = { title: 'Integritet · Callmine' }

const num = (v: unknown) => (typeof v === 'number' ? v : null)

/** En rad i loggen, i klartext. Kundens namn sparas aldrig i loggen. */
function describe(action: keyof typeof PRIVACY_ACTION_LABELS, d: Record<string, unknown>) {
  const calls = num(d.calls)
  const n = (c: number) => (c === 1 ? 'ett samtal' : `${c} samtal`)
  switch (action) {
    case 'purge_audio':
      return calls != null ? `Ljudet i ${n(calls)} äldre än ${retentionLabel(num(d.retention_days))}` : ''
    case 'purge_transcript':
      return calls != null ? `Transkriptet i ${n(calls)} äldre än ${retentionLabel(num(d.retention_days))}` : ''
    case 'delete_customer':
      return calls != null ? `${n(calls)[0].toUpperCase()}${n(calls).slice(1)} och allt som hörde till dem` : ''
    case 'delete_call':
      return 'Ljud, transkript, analys och återkoppling'
    case 'retention_changed':
      return `Ljud: ${retentionLabel(num(d.audio_retention_days))}. Transkript: ${retentionLabel(num(d.transcript_retention_days))}.`
  }
}

export default async function PrivacyPage() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const { isAdmin, settings, log } = await loadPrivacy()

  return (
    <div className="page-stack">
      <PageHead
        eyebrow="Integritet"
        title="Hur länge samtalen sparas"
        lede="Inspelningar och transkript innehåller personuppgifter. Här väljer ni hur länge de sparas, ser vad som gallrats och hittar mallarna inför avtal och information till dem ni ringer."
      />

      <section className="card">
        <div className="card-head">
          <h2 className="h-card">Gallring</h2>
          {settings.updatedAt && <span className="meta">Ändrad {formatDate(settings.updatedAt)}</span>}
        </div>
        <div className="card-pad pt-2">
          <RetentionForm audioDays={settings.audioDays} transcriptDays={settings.transcriptDays} locked={!isAdmin} />
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="card-head">
          <h2 className="h-card">Logg</h2>
          <span className="meta">De senaste 20 händelserna</span>
        </div>
        {log.length ? (
          <ul>
            {log.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line px-6 py-3.5 text-[13.5px]">
                <span className="min-w-0">
                  <span className="block">{PRIVACY_ACTION_LABELS[r.action] ?? r.action}</span>
                  <span className="block text-[12.5px] text-muted">{describe(r.action, r.details)}</span>
                </span>
                <span className="meta shrink-0 text-right">
                  {formatDate(r.created_at)}
                  <span className="block">{r.actor ? (r.actorEmail ?? 'En administratör') : 'Automatiskt'}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState inline title="Inget gallrat eller raderat ännu">
            Gallringen körs en gång per natt. Raderingar av kunder och samtal hamnar också här.
          </EmptyState>
        )}
      </section>

      <section className="card overflow-hidden">
        <div className="card-head">
          <h2 className="h-card">Dokument</h2>
          <span className="meta">Utkast, granskas av jurist</span>
        </div>
        <ul>
          {LEGAL_DOCS.map((d) => (
            <li key={d.slug} className="border-t border-line">
              <Link href={`/integritet/dokument/${d.slug}`} className="flex items-baseline justify-between gap-4 px-6 py-3.5 text-[13.5px] hover:bg-white/[0.03]">
                <span>{d.title}</span>
                <span className="meta text-right">{d.hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="card-quiet card-pad">
        <h2 className="h-card">Radera på begäran</h2>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          När någon ber att bli raderad: öppna kunden under Kunder och välj Radera kunden längst ned. Ett enskilt samtal raderas
          under Mer om samtalet på samtalets sida. Bara administratörer kan radera.
          {isDemo() && ' Exempelläget raderar inget.'}
        </p>
      </section>
    </div>
  )
}
