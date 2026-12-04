import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { CheckoutStatus } from '@/components/site/checkout-status'
import { PLANS } from '@/lib/billing/plans'

export const metadata: Metadata = {
  title: 'Priser · Callmine',
  description: 'Per säljare och månad. Ingen bindningstid.',
}

const FAQ = [
  ['Finns det bindningstid?', 'Nej. Ni betalar månad för månad och kan säga upp när som helst.'],
  ['Vad räknas som en säljare?', 'En person vars samtal analyseras. Chefer och admin som bara tittar är gratis.'],
  ['Var lagras samtalen?', 'Inom EU. Ni väljer hur länge inspelningar sparas, och inget används för att träna AI-modeller.'],
  ['Hur snabbt är vi igång?', 'Oftast samma dag. Telefonin kopplas med en webhook och CRM:et med ett klick eller via Zapier.'],
]

export default function Pricing() {
  return (
    <div className="pt-16">
      <div className="mx-auto max-w-[720px] text-center">
        <p className="micro">Priser</p>
        <h1 className="display mt-4 text-[42px] leading-tight sm:text-[56px]">Betala per säljare. Behåll affärerna.</h1>
        <p className="mt-4 text-[15px] text-muted">Ingen bindningstid. Priserna är exklusive moms.</p>
        <Suspense>
          <CheckoutStatus />
        </Suspense>
      </div>

      <div className="mt-14 grid gap-6 lg:grid-cols-3">
        {PLANS.map((p) => (
          <section key={p.id} className={`card flex flex-col p-7 ${p.highlight ? 'card-glow instr' : ''}`}>
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] tracking-[-0.02em]">{p.name}</h2>
              {p.highlight && <span className="font-mono text-[10.5px] tracking-[0.1em] text-gold-soft uppercase">Mest vald</span>}
            </div>
            <p className="mt-2 text-[13.5px] text-muted">{p.lede}</p>
            <p className="mt-6">
              {p.price ? (
                <>
                  <span className="display text-[44px]">{p.price} kr</span>
                  <span className="ml-1.5 text-[13px] text-muted">per säljare och månad</span>
                </>
              ) : (
                <span className="display text-[44px]">Offert</span>
              )}
            </p>
            <ul className="mt-6 flex-1 space-y-2.5 text-[13.5px]">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5">
                  <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0 text-gold-soft" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  {f}
                </li>
              ))}
            </ul>
            {p.price ? (
              <form action="/api/checkout" method="post" className="mt-7 flex items-end gap-3">
                <input type="hidden" name="plan" value={p.id} />
                <label className="w-24">
                  <span className="label">Säljare</span>
                  <input name="seats" type="number" min={1} defaultValue={5} className="field mt-1.5" />
                </label>
                <button className={`btn flex-1 ${p.highlight ? '' : 'btn-ghost'}`}>Kom igång</button>
              </form>
            ) : (
              <Link href="/start#boka" className="btn btn-ghost mt-7">
                Prata med oss
              </Link>
            )}
          </section>
        ))}
      </div>

      <section className="mx-auto mt-24 max-w-[820px]">
        <p className="micro rule">Vanliga frågor</p>
        <dl className="mt-6 divide-y divide-line">
          {FAQ.map(([q2, a]) => (
            <div key={q2} className="grid gap-2 py-5 sm:grid-cols-[1fr_1.4fr]">
              <dt className="text-[15px]">{q2}</dt>
              <dd className="text-[14px] leading-relaxed text-muted">{a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
