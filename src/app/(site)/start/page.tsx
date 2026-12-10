import type { Metadata } from 'next'
import Link from 'next/link'
import { BookDemo } from '@/components/site/book-demo'
import { LeakPanel } from '@/components/insights/leak-flow'
import { Roi } from '@/components/site/roi'
import { Dial } from '@/components/ui/dial'
import { EXAMPLE_LEAK } from '@/lib/insights/leak'

export const metadata: Metadata = {
  title: 'Callmine: affärerna som redan finns i era samtal',
  description: 'Callmine lyssnar på säljsamtalen, hittar affärerna som missades och ser till att någon ringer tillbaka.',
}

const STEPS = [
  {
    n: '01',
    title: 'Samtalen kommer in',
    text: 'Koppla telefonin en gång. Varje avslutat samtal skickas till Callmine automatiskt, utan att säljarna gör något.',
  },
  {
    n: '02',
    title: 'Callmine hittar affärerna',
    text: 'AI:n läser varje samtal och hittar köpsignaler, merförsäljning och avslut som aldrig blev av, med kundens egna ord som bevis.',
  },
  {
    n: '03',
    title: 'Agenterna gör jobbet',
    text: 'Säljaren får en ringlista med färdig öppningsfras. Offert, uppföljningsmejl och CRM sköts av agenter som du slår på och av.',
  },
]

const FEATURES = [
  { title: 'Ringlistan', text: 'Affärerna sorterade efter chans och värde. Säljaren vet vem som ska ringas och vad som ska sägas.' },
  { title: 'Agenter', text: 'Skriver uppföljningen, fyller i CRM:et, tar fram offerten och bokar mötet. Du godkänner eller låter dem köra.' },
  { title: 'Coach', text: 'Visar vad era bästa säljare gör annorlunda, mönster i samtalen och konkreta tips per säljare.' },
  { title: 'Prospektering', text: 'Kunderna nämner andra bolag i samtalen. Callmine fångar tipsen och skriver första kontakten.' },
]

const QUOTES = [
  { type: 'Köpsignal', c: '#34d399', q: 'Kan du skicka en offert på sex användare till? Helst före fredag.' },
  { type: 'Merförsäljning', c: '#a78bfa', q: 'Vi har anställt sex målare till i höst, så vi behöver fler användare.' },
  { type: 'Missat avslut', c: '#fbbf24', q: 'Jag återkommer om det, jag har ett möte nu.' },
]

const AUDIT_STEPS = [
  { title: 'Ni skickar samtalen', text: 'Exportera 30–50 inspelade säljsamtal från växeln. Vi mejlar en länk att ladda upp till.' },
  { title: 'Callmine går igenom dem', text: 'Varje samtal analyseras: köpsignaler, offerter som aldrig skickades och kunder på väg att lämna.' },
  { title: 'Ni får rapporten', text: 'Vilka kunder ni ska ringa i dag, med kundens egna ord, och vad som läcker i kronor. Vi går igenom den på 20 minuter.' },
]

/** Utdrag ur exempelrevisionen (/r/demo). Påhittade bolag och belopp. */
const AUDIT_ROWS = [
  { company: 'Holmtorp Fastigheter', value: '220 000 kr', quote: 'Ärligt talat funderar vi på att byta när avtalet går ut i mars.' },
  { company: 'Nordvik Bygg AB', value: '120 000 kr', quote: 'Vad skulle det kosta för 24 användare med samtalsinspelning?' },
]

const AUDIT_FACTS = [
  ['Avtal först', 'Ni får ett avtal om hur samtalen hanteras innan ni skickar något.'],
  ['Inget att installera', 'Revisionen görs på inspelningar ni redan har. Säljarna behöver inte göra något.'],
]

export default function Start() {
  return (
    <div className="space-y-28 pt-16 sm:pt-24">
      <section className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr]">
        <div className="page-hero">
          <p className="micro">Revenue intelligence för säljteam</p>
          <h1 className="display mt-5 text-[46px] leading-[1.02] sm:text-[68px]">
            Affärerna finns redan i era samtal.
            <span className="block text-gold-soft glow-text">Callmine hittar dem.</span>
          </h1>
          <p className="mt-6 max-w-[520px] text-[17px] leading-relaxed text-muted">
            Kunder säger ja, ber om offerter och nämner nya behov, och sedan händer ingenting. Callmine lyssnar på varje samtal och ser
            till att affären inte rinner ut.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#boka" className="btn btn-primary btn-lg">
              Boka en samtalsrevision
            </Link>
            <Link href="/demo" className="btn btn-ghost btn-lg">
              Se ett samtal analyseras
            </Link>
          </div>
          <p className="mt-6 font-mono text-[11px] tracking-[0.08em] text-faint uppercase">
            Igång på en dag · Data inom EU · Fungerar med ert CRM
          </p>
        </div>

        <div className="relative">
          <div className="card card-glow instr p-7">
            <div className="flex items-start justify-between gap-6">
              <div>
                <p className="micro">Möjlighet hittad</p>
                <p className="mt-2 text-[22px] tracking-[-0.02em]">Wallgrens Måleri</p>
                <p className="display mt-3 text-[38px] text-gold-soft">86 400 kr</p>
                <p className="mt-1 text-[12.5px] text-muted">Säljare Elin · samtalet slutade för 4 minuter sedan</p>
              </div>
              <Dial value={82} size={104} />
            </div>
            <ul className="mt-6 space-y-2.5">
              {QUOTES.map((x, i) => (
                <li
                  key={x.type}
                  className="glass rise rounded-2xl p-3.5"
                  style={{ '--delay': `${0.4 + i * 0.25}s` } as React.CSSProperties}
                >
                  <span className="font-mono text-[10.5px] tracking-[0.08em] uppercase" style={{ color: x.c }}>
                    {x.type}
                  </span>
                  <p className="mt-1 text-[14.5px] leading-snug">”{x.q}”</p>
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-line pt-4 text-[13px] text-muted">
              <span className="text-ink">Nästa steg:</span> Skicka offerten idag och boka en kort genomgång torsdag. Utkastet ligger klart.
            </p>
          </div>
        </div>
      </section>

      <section id="sa-funkar-det" className="scroll-mt-24">
        <p className="micro rule">Så funkar det</p>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="card p-7">
              <span className="font-mono text-[12px] text-gold-soft">{s.n}</span>
              <h2 className="mt-4 text-[22px] tracking-[-0.02em]">{s.title}</h2>
              <p className="mt-3 text-[14px] leading-relaxed text-muted">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="border-t border-line pt-5">
              <h3 className="text-[17px] tracking-[-0.015em]">{f.title}</h3>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="lacker" className="scroll-mt-24">
        <p className="micro rule">Här tappar säljteam pengar</p>
        <h2 className="display mt-5 max-w-[720px] text-[36px] leading-tight sm:text-[46px]">
          De flesta affärer försvinner inte i samtalet. De försvinner efteråt.
        </h2>
        <p className="mt-4 max-w-[600px] text-[15px] leading-relaxed text-muted">
          Ett påhittat exempel: åtta säljare under ett kvartal. Varje band är kronor, och det som böjer av nedåt är det som aldrig blev en
          affär.
        </p>
        <div className="card card-glow instr mt-10 p-6 sm:p-8">
          <LeakPanel flow={EXAMPLE_LEAK} uid="leak-start" example />
        </div>
      </section>

      <section id="raknare" className="scroll-mt-24">
        <p className="micro rule">Räkna på er</p>
        <h2 className="display mt-5 max-w-[720px] text-[36px] leading-tight sm:text-[46px]">Hur mycket rinner ut i samtal som redan är ringda?</h2>
        <div className="mt-10">
          <Roi />
        </div>
      </section>

      <section className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <p className="micro rule">Kopplas till det ni har</p>
          <p className="mt-5 text-[15px] leading-relaxed text-muted">
            Telefoni via webhook från er operatör, CRM via HubSpot, Pipedrive, Salesforce eller vilket system som helst via Zapier,
            Make och n8n. Slack, Teams och mejl för aviseringar.
          </p>
        </div>
        <dl className="grid gap-6 sm:grid-cols-2">
          {[
            ['Data inom EU', 'Inspelningar och analyser lagras i EU och raderas efter den tid ni väljer.'],
            ['Ni äger datan', 'Ingen data används för att träna modeller. Exportera eller radera när ni vill.'],
            ['Inget nytt för säljarna', 'De ringer som vanligt. Callmine jobbar i bakgrunden och hör av sig när det finns något.'],
            ['Igång på en dag', 'Koppla telefonin, koppla CRM:et och välj agenter. Första affären syns ofta samma vecka.'],
          ].map(([t, d]) => (
            <div key={t}>
              <dt className="text-[15px]">{t}</dt>
              <dd className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="boka" className="scroll-mt-24">
        <p className="micro rule">Samtalsrevisionen</p>
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
          <div>
            <h2 className="display text-[36px] leading-tight sm:text-[46px]">Få svart på vitt vad som ligger kvar i era samtal.</h2>
            <p className="mt-4 max-w-[520px] text-[15px] leading-relaxed text-muted">
              Skicka 30–50 inspelade säljsamtal. Inom 48 timmar får ni en rapport som visar, i kronor, vilka affärer som gled iväg
              och vilka kunder ni ska ringa först.
            </p>
            <ol className="mt-8 space-y-5">
              {AUDIT_STEPS.map((s, i) => (
                <li key={s.title} className="grid grid-cols-[28px_1fr] gap-3">
                  <span className="font-mono text-[12px] text-faint">0{i + 1}</span>
                  <div>
                    <p className="text-[15px]">{s.title}</p>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>

            {/* Vad man får: ett utdrag ur exempelrapporten. Siffrorna är påhittade och märkta så. */}
            <div className="card mt-9 overflow-hidden p-0">
              <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
                <span className="micro">Ur en rapport</span>
                <span className="lf-example font-mono uppercase">Exempel</span>
              </div>
              <div className="px-5 py-5">
                <p className="text-[13.5px] text-muted">I 13 samtal hittade vi</p>
                <p className="money num-lg mt-1">504 400 kr</p>
                <p className="mt-1 text-[13.5px] text-muted">i affärer som glidit iväg.</p>
              </div>
              <ul className="divide-y divide-line border-t border-line">
                {AUDIT_ROWS.map((r) => (
                  <li key={r.company} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 px-5 py-3.5">
                    <p className="text-[14px]">{r.company}</p>
                    <p className="money font-mono text-[13px] tabular-nums">{r.value}</p>
                    <p className="col-span-2 text-[13px] leading-snug text-muted">”{r.quote}”</p>
                  </li>
                ))}
              </ul>
              <div className="border-t border-line px-5 py-3.5">
                <Link href="/r/demo" className="text-[13.5px] text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
                  Se hela exempelrapporten
                </Link>
              </div>
            </div>
          </div>

          <div className="lg:sticky lg:top-24 lg:self-start">
            <BookDemo kind="revision" />
            <dl className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {AUDIT_FACTS.map(([t, d]) => (
                <div key={t}>
                  <dt className="text-[14px]">{t}</dt>
                  <dd className="mt-1 text-[13px] leading-relaxed text-muted">{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </div>
  )
}
