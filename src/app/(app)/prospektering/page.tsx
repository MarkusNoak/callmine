import { connection } from 'next/server'
import { AddProspect } from '@/components/prospect/add-prospect'
import { ProspectCard } from '@/components/prospect/prospect-card'
import { customerPoints, prospectPoints, SwedenMap } from '@/components/prospect/sweden-map'
import { Rolling } from '@/components/ui/rolling'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { isDemo, isReady, listCalls, listProspects } from '@/lib/data'
import { getBusinessProfile } from '@/lib/profile/store'
import { formatMoney } from '@/lib/utils'

// Bolagsdata som kan kopplas för att hitta liknande bolag. Kräver avtal och nyckel hos leverantören.
const SOURCES = [
  { name: 'Bolagsverket och SCB', what: 'Bransch, storlek och säte för svenska bolag', env: 'BOLAGSDATA_API_KEY' },
  { name: 'Allabolag', what: 'Omsättning, tillväxt och styrelse', env: 'ALLABOLAG_API_KEY' },
  { name: 'Apollo eller Clay', what: 'Rätt kontaktperson och e-post', env: 'APOLLO_API_KEY' },
]

export default async function Prospecting() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const calls = await listCalls()
  const [{ profile, prospects }, business] = await Promise.all([listProspects(calls), getBusinessProfile()])
  const referrals = prospects.filter((p) => p.source === 'referral')
  const lookalikes = prospects.filter((p) => p.source !== 'referral')
  const potential = Math.round(prospects.length * profile.avgValue)
  const hasData = SOURCES.some((s) => process.env[s.env])

  return (
    <div>
      <PageHead
        eyebrow="Prospektering"
        title="Nästa kund finns redan i era samtal"
        lede="Callmine lär sig vilka som köper av er, plockar upp bolag som kunderna själva nämner och skriver det första mejlet med kundernas egna ord."
      />

      <section className="grid gap-5 lg:grid-cols-[1fr_1.25fr]">
        <div className="card card-glow relative overflow-hidden p-7">
          <span className="pointer-events-none absolute -top-32 -left-24 size-80 rounded-full bg-[#34d399]/12 blur-3xl" aria-hidden />
          <p className="micro relative">Möjligt värde i nya bolag</p>
          <Rolling text={formatMoney(potential)} className="display glow-text relative mt-4 text-[52px] sm:text-[68px]" />
          <p className="relative mt-3 text-[14px] text-muted">
            {prospects.length} bolag att kontakta · {referrals.length} tips direkt från kunderna · snittaffär {formatMoney(profile.avgValue)}
          </p>
        </div>

        <div className="card relative overflow-hidden p-7">
          <p className="micro">Så ser era bästa kunder ut</p>
          <p className="mt-1.5 text-[12.5px] text-faint">Byggt av {profile.basis} samtal som blev affär eller är nära.</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {profile.industries.map((i) => (
              <span key={i.name} className="rounded-full bg-white/[0.06] px-3 py-1 text-[12.5px] shadow-[var(--shadow-chip)]">
                {i.name}
              </span>
            ))}
            {profile.products.map((p) => (
              <span key={p} className="rounded-full px-3 py-1 text-[12.5px] text-muted shadow-[inset_0_0_0_1px_rgb(255_255_255/.1)]">
                {p}
              </span>
            ))}
          </div>
          <ul className="mt-5 grid gap-2 text-[13.5px]">
            {profile.needs.slice(0, 3).map((n) => (
              <li key={n} className="flex gap-2.5">
                <i className="mt-2 size-1.5 shrink-0 rounded-full bg-gold-soft shadow-[0_0_8px_rgb(233_216_166/.8)]" />
                <span className="text-ink/90">{n}</span>
              </li>
            ))}
          </ul>
          {profile.quotes[0] && (
            <p className="mt-5 border-l border-white/15 pl-3 text-[13px] text-muted">
              ”{profile.quotes[0].text}” <span className="text-faint">· {profile.quotes[0].customer}</span>
            </p>
          )}
        </div>
      </section>

      <div className="mt-5">
        <SwedenMap
          uid="prospektering"
          points={[...customerPoints(calls), ...prospectPoints(prospects, calls, profile.avgValue)]}
          regions={business.icp.regions}
        />
      </div>

      <section className="mt-12">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="micro">Tips från samtalen</p>
            <h2 className="display mt-2 text-[28px]">Bolag som kunderna själva nämnt</h2>
          </div>
          <p className="hidden max-w-[360px] text-right text-[13px] text-muted sm:block">
            Det varmaste som finns: någon har redan pekat ut dem. Varje tips har kundens egna ord som belägg.
          </p>
        </div>
        {referrals.length ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {referrals.map((p) => (
              <ProspectCard key={p.id} p={p} locked={isDemo()} />
            ))}
          </div>
        ) : (
          <p className="card px-6 py-8 text-center text-[14px] text-muted">
            Inga tips än. När en kund nämner ett annat bolag i ett samtal dyker det upp här.
          </p>
        )}
      </section>

      <section className="mt-12">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="micro">Liknar era kunder</p>
            <h2 className="display mt-2 text-[28px]">Bolag i samma läge</h2>
          </div>
          <p className="hidden max-w-[360px] text-right text-[13px] text-muted sm:block">
            Samma bransch, storlek och tillväxt som de som köpt. Kräver att bolagsdata är kopplad.
          </p>
        </div>
        {lookalikes.length > 0 && (
          <div className="mb-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {lookalikes.map((p) => (
              <ProspectCard key={p.id} p={p} locked={isDemo()} />
            ))}
          </div>
        )}
        {!hasData && (
          <div className="card grid gap-4 p-6 sm:grid-cols-3">
            {SOURCES.map((s) => (
              <div key={s.name}>
                <p className="text-[14px]">{s.name}</p>
                <p className="mt-1 text-[12.5px] text-muted">{s.what}</p>
                <p className="mt-2 font-mono text-[10.5px] text-faint">{s.env}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <p className="micro">Lägg till ett bolag</p>
        <h2 className="display mt-2 mb-5 text-[28px]">Har du ett bolag i tankarna?</h2>
        <AddProspect locked={isDemo()} />
      </section>

      <p className="mt-10 max-w-2xl text-[12px] leading-relaxed text-faint">
        Kontakt med företagsadresser bygger på berättigat intresse. Callmine sparar underlaget för varje bolag, och den som
        inte vill bli kontaktad tas bort från listan för gott.
      </p>
    </div>
  )
}
