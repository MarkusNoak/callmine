import Link from 'next/link'
import { connection } from 'next/server'
import { Dial } from '@/components/ui/dial'
import { crmStatus } from '@/lib/crm'
import { getAgentStates, isDemo, isReady, listCalls } from '@/lib/data'
import { isSupabaseConfigured } from '@/lib/supabase/admin'
import { getBusinessProfile } from '@/lib/profile/store'
import { completeness } from '@/lib/profile/types'
import { telephonyStatusAll } from '@/lib/telephony'

interface Step {
  title: string
  text: string
  done: boolean
  href: string
  action: string
  detail?: string
}

/**
 * Kom igång: fem steg från tomt konto till första hittade affären. Varje
 * steg läser av om det redan är klart, så att listan alltid stämmer.
 */
export default async function Onboarding() {
  await connection()
  const demo = isDemo()
  const phones = telephonyStatusAll().filter((t) => t.connected)
  const crm = crmStatus()
  const agents = isReady() ? await getAgentStates() : null
  const on = agents ? Object.values(agents).filter(Boolean).length : 0
  const calls = isReady() ? await listCalls() : []
  const found = calls.filter((c) => c.is_lead).length
  const prof = completeness(await getBusinessProfile())

  const steps: Step[] = [
    {
      title: 'Beskriv verksamheten',
      text: 'Produkter, priser, idealkund och tonläge. Klistra in er webbadress så fyller AI:n i ett utkast på en halv minut.',
      done: prof.done >= 3,
      href: '/profil',
      action: 'Fyll i profilen',
      detail: prof.done ? `${prof.done} av ${prof.total} delar ifyllda` : undefined,
    },
    {
      title: 'Koppla telefonin',
      text: 'Lägg in Callmines webhook hos er operatör. Varje avslutat samtal skickas hit automatiskt.',
      done: demo || phones.length > 0,
      href: '/integrationer',
      action: 'Välj operatör',
      detail: demo ? 'Telness ansluten' : phones.map((p) => p.name).join(', ') || undefined,
    },
    {
      title: 'Koppla CRM:et',
      text: 'Så loggar agenterna samtalen och skapar affärer där säljarna redan jobbar.',
      done: demo || crm.connected,
      href: '/integrationer',
      action: 'Koppla CRM',
      detail: demo ? 'HubSpot anslutet' : crm.connected ? `${crm.name} anslutet` : undefined,
    },
    {
      title: 'Välj agenter',
      text: 'Bestäm vad som ska ske automatiskt och vad du vill godkänna först. Det går att ändra när som helst.',
      done: on > 0,
      href: '/agenter',
      action: 'Välj agenter',
      detail: on ? `${on} agenter på` : undefined,
    },
    {
      title: 'Första affären',
      text: 'Ladda upp ett par gamla samtal för att se resultat direkt, eller vänta på att dagens samtal kommer in.',
      done: found > 0,
      href: found ? '/ringlista' : '/ladda-upp',
      action: found ? 'Öppna ringlistan' : 'Ladda upp samtal',
      detail: found ? `${found} affärer hittade i ${calls.length} samtal` : undefined,
    },
  ]
  const doneCount = steps.filter((s) => s.done).length
  const next = steps.find((s) => !s.done)

  return (
    <div className="grid gap-10 pt-4 lg:grid-cols-[1fr_1.4fr]">
      <div>
        <p className="micro">Kom igång</p>
        <h1 className="display mt-4 text-[40px] leading-tight sm:text-[52px]">
          {next ? 'Fem steg till första affären.' : 'Allt är på plats.'}
        </h1>
        <p className="mt-4 max-w-[420px] text-[15px] leading-relaxed text-muted">
          {next
            ? 'De flesta är klara på under en timme. Stegen bockas av av sig själva när kopplingen fungerar.'
            : 'Callmine lyssnar på samtalen och agenterna gör uppföljningen. Nu gäller det bara att ringa.'}
        </p>
        <div className="mt-8 flex items-center gap-5">
          <Dial value={Math.round((doneCount / steps.length) * 100)} size={104} />
          <div>
            <p className="text-[15px]">
              {doneCount} av {steps.length} klara
            </p>
            {next && (
              <Link href={next.href} className="btn mt-3">
                {next.action}
              </Link>
            )}
          </div>
        </div>
        {!isSupabaseConfigured() && !demo && (
          <p className="mt-8 text-[12.5px] text-faint">Databasen är inte kopplad ännu, så inget sparas. Lägg in Supabase-nycklarna först.</p>
        )}
      </div>

      <ol className="relative space-y-4">
        <span className="absolute top-6 bottom-6 left-[19px] w-px bg-[repeating-linear-gradient(to_bottom,rgb(233_216_166/.4)_0_2px,transparent_2px_6px)]" aria-hidden />
        {steps.map((s, i) => (
          <li key={s.title} className="onb-step relative grid grid-cols-[40px_1fr] gap-4" data-done={s.done}>
            <span className="onb-dot moment z-10 mt-5 size-[38px] font-mono text-[12px] ring-4 ring-paper" style={{ '--c': s.done ? '#34d399' : '#e9d8a6' } as React.CSSProperties}>
              {s.done ? (
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
            <div className={`card p-6 ${s === next ? 'card-glow' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[19px] tracking-[-0.02em]">{s.title}</h2>
                  <p className="mt-1.5 max-w-[460px] text-[13.5px] leading-relaxed text-muted">{s.text}</p>
                  {s.detail && <p className="mt-2 font-mono text-[11px] text-ok">{s.detail}</p>}
                </div>
                <Link href={s.href} className={`btn ${s === next ? '' : 'btn-ghost'}`}>
                  {s.done ? 'Ändra' : s.action}
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}
