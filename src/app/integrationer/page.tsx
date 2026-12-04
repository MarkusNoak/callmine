import { connection } from 'next/server'
import { Icon } from '@/components/ui/icons'
import { PageHead } from '@/components/ui/page-head'
import { Pill } from '@/components/ui/tag'
import { SourcesDiagram } from '@/components/sources-diagram'
import { CRM_PROVIDERS, crmStatus } from '@/lib/crm'
import { isDemo } from '@/lib/data'
import { TELEPHONY_PROVIDERS, telephonyStatusAll } from '@/lib/telephony'
import { isGoogleConfigured } from '@/lib/google'

function Row({ name, on, soon, note }: { name: string; on: boolean; soon?: boolean; note?: string }) {
  return (
    <li className="flex items-center justify-between gap-3 border-t border-line py-3.5 text-[13.5px] first:border-t-0">
      <span>
        {name}
        {note && <span className="block text-xs text-muted">{note}</span>}
      </span>
      {on ? <Pill tone="ok">Ansluten</Pill> : soon ? <Pill tone="muted">Kommer</Pill> : <Pill tone="wait">Inte ansluten</Pill>}
    </li>
  )
}

function Group({ icon, title, lede, children }: { icon: Parameters<typeof Icon>[0]['name']; title: string; lede: string; children: React.ReactNode }) {
  return (
    <section className="card p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-gold-soft to-gold text-paper shadow-[0_8px_28px_-6px_rgb(226_192_107/.7)]">
          <Icon name={icon} className="size-[17px]" />
        </span>
        <h2 className="text-[18px] tracking-[-0.02em]">{title}</h2>
      </div>
      <p className="mt-2 text-[13px] text-muted">{lede}</p>
      <ul className="mt-3">{children}</ul>
    </section>
  )
}

export default async function Integrations() {
  // Kopplingarna läses vid anropet, så att nya nycklar syns utan nytt bygge.
  await connection()
  const demo = isDemo()
  const env = (k: string) => demo || Boolean(process.env[k])
  const crm = crmStatus()
  const phones = new Map(telephonyStatusAll().map((t) => [t.provider, t]))

  return (
    <div>
      <PageHead
        eyebrow="Integrationer"
        title="Kopplas till de system ni redan har"
        lede="Appen kopplas till kundens befintliga system. Analysen och agenterna fungerar likadant oavsett vilket CRM eller vilken operatör som används."
      />
      <SourcesDiagram />
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <Group icon="phone" title="Telefoni" lede="Avslutade samtal skickas till appens webhook med en länk till inspelningen. Analysen startar direkt.">
          {TELEPHONY_PROVIDERS.map((p) => (
            <Row
              key={p.id}
              name={p.name}
              on={demo ? p.id === 'telness' : !!phones.get(p.id)?.connected}
              soon={!p.available}
              note={p.available ? `POST ${phones.get(p.id)?.webhookPath ?? `/api/telephony/${p.id}`}` : undefined}
            />
          ))}
        </Group>
        <Group icon="crm" title="CRM" lede="CRM-agenten loggar samtal och skapar affärer i kundens eget CRM.">
          {CRM_PROVIDERS.map((p) => (
            <Row
              key={p.id}
              name={p.name}
              on={demo ? p.id === 'hubspot' : p.id === crm.provider && crm.connected}
              soon={!p.available}
              note={p.id === 'webhook' ? 'Vilket CRM som helst via Zapier, Make eller n8n' : 'beta' in p && p.beta ? 'Beta' : undefined}
            />
          ))}
        </Group>
        <Group icon="slack" title="Slack" lede="Pingen till säljaren när ett samtal blir ett lead.">
          <Row name="Slack" on={env('SLACK_WEBHOOK_URL')} note={env('SLACK_USER_MAP') ? 'Säljare nämns med namn i Slack' : undefined} />
        </Group>
        <Group icon="mail" title="Mejl och kalender" lede="Mejlanalys och bokning läser säljarnas inkorgar och kalendrar.">
          <Row name="Google Workspace" on={demo || isGoogleConfigured()} note="Gmail och Google Kalender" />
          <Row name="Microsoft 365" on={false} soon />
        </Group>
      </div>
    </div>
  )
}
