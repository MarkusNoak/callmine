import { ProfileMount } from './mount'
import { SIGNAL_KIND_LABELS, SIGNAL_KINDS, UNITS, type BusinessProfile, type Product } from '@/lib/profile/types'

function Section({ n, title, lede, children }: { n: string; title: string; lede: string; children: React.ReactNode }) {
  return (
    <section className="card p-6 sm:p-7" data-filled>
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-[11px] text-gold-soft">{n}</span>
        <h2 className="text-[19px] tracking-[-0.02em]">{title}</h2>
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{lede}</p>
      <div className="mt-5">{children}</div>
    </section>
  )
}

function Field({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      <span className="mt-1.5 block">{children}</span>
    </label>
  )
}

function ProductRow({ p }: { p?: Product }) {
  return (
    <div className="profile-row grid grid-cols-[1.4fr_0.8fr_0.8fr_auto_1.4fr_auto] items-center gap-2" data-row>
      <input name="name" defaultValue={p?.name} placeholder="Produkt" className="field" aria-label="Produkt" />
      <input name="price" defaultValue={p?.price || ''} placeholder="Pris" inputMode="decimal" className="field tabular-nums" aria-label="Pris i kronor" />
      <select name="unit" defaultValue={p?.unit ?? 'månad'} className="field" aria-label="Per">
        {UNITS.map((u) => (
          <option key={u} value={u}>
            per {u}
          </option>
        ))}
      </select>
      <label className="flex items-center gap-1.5 text-[12px] whitespace-nowrap text-muted">
        <input type="checkbox" name="per_user" defaultChecked={p?.per_user} className="accent-[#e9d8a6]" />
        per användare
      </label>
      <input name="note" defaultValue={p?.note} placeholder="Kort beskrivning" className="field" aria-label="Beskrivning" />
      <button type="button" data-remove className="profile-x" aria-label="Ta bort raden">
        <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  )
}

function SignalRow({ s }: { s?: BusinessProfile['signals'][number] }) {
  return (
    <div className="profile-row grid grid-cols-[1.6fr_1fr_auto] items-center gap-2" data-row>
      <input name="phrase" defaultValue={s?.phrase} placeholder="Till exempel ”nytt kontor”" className="field" aria-label="Fras" />
      <select name="kind" defaultValue={s?.kind ?? 'buying_signal'} className="field" aria-label="Betyder">
        {SIGNAL_KINDS.map((k) => (
          <option key={k} value={k}>
            {SIGNAL_KIND_LABELS[k]}
          </option>
        ))}
      </select>
      <button type="button" data-remove className="profile-x" aria-label="Ta bort raden">
        <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  )
}

function AddButton({ kind, label }: { kind: string; label: string }) {
  return (
    <button type="button" data-add={kind} className="btn btn-ghost mt-3">
      + {label}
    </button>
  )
}

/**
 * Hela profilsidans formulär och förhandsvisning. Allt beteende finns i
 * lib/profile/editor.ts, så att formuläret fungerar även utan React.
 */
export function ProfileEditor({ profile }: { profile: BusinessProfile }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]" data-profile>
      <ProfileMount />
      <div className="space-y-6">
        <section className="card card-glow instr p-6 sm:p-7">
          <p className="micro">Snabbast: börja från er webbplats</p>
          <p className="mt-2 max-w-[560px] text-[14px] leading-relaxed text-muted">
            AI:n läser webbplatsen och fyller i ett utkast: vad ni säljer, priser som står där, fraser som brukar betyda affär och ert tonläge.
            Ni granskar och sparar.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <input name="draft-url" defaultValue={profile.website} placeholder="dittbolag.se" className="field max-w-[340px] flex-1" aria-label="Webbadress" />
            <button type="button" data-profile-draft className="btn">
              <span className="profile-spin" aria-hidden />
              Fyll i från webbplatsen
            </button>
          </div>
        </section>

        <div className="space-y-6" data-profile-form>
          <Section n="01" title="Om bolaget" lede="Kort om vad ni gör. Det hjälper AI:n att skilja en affär från småprat.">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Bolag">
                <input name="company" defaultValue={profile.company} className="field" />
              </Field>
              <Field label="Webbplats">
                <input name="website" defaultValue={profile.website} className="field" />
              </Field>
              <Field label="Bransch">
                <input name="industry" defaultValue={profile.industry} className="field" />
              </Field>
              <Field label="Vad ni säljer och till vem" className="sm:col-span-3">
                <textarea name="offering" defaultValue={profile.offering} rows={2} className="field" />
              </Field>
            </div>
          </Section>

          <Section
            n="02"
            title="Produkter och priser"
            lede="Med listpriser räknas varje affär på er prislista. ”Sex användare till” blir ett belopp i kronor i stället för en gissning."
          >
            <div className="space-y-2" data-rows="products">
              {profile.products.map((p, i) => (
                <ProductRow key={i} p={p} />
              ))}
            </div>
            <div hidden data-template="products">
              <ProductRow />
            </div>
            <AddButton kind="products" label="Lägg till produkt" />
          </Section>

          <Section
            n="03"
            title="Fraser som betyder affär"
            lede="Saker era kunder säger när något är på gång. Callmine lyssnar extra efter dem, men det är alltid kundens egna ord som avgör."
          >
            <div className="space-y-2" data-rows="signals">
              {profile.signals.map((s, i) => (
                <SignalRow key={i} s={s} />
              ))}
            </div>
            <div hidden data-template="signals">
              <SignalRow />
            </div>
            <AddButton kind="signals" label="Lägg till fras" />
          </Section>

          <Section n="04" title="Idealkund" lede="Styr prospekteringen och vilka affärer som hamnar högst i ringlistan.">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Branscher, med komma emellan" className="sm:col-span-3">
                <input name="icp.industries" defaultValue={profile.icp.industries.join(', ')} className="field" />
              </Field>
              <Field label="Storlek">
                <input name="icp.size" defaultValue={profile.icp.size} placeholder="10–200 anställda" className="field" />
              </Field>
              <Field label="Områden" className="sm:col-span-2">
                <input name="icp.regions" defaultValue={profile.icp.regions.join(', ')} placeholder="Stockholm, Mälardalen" className="field" />
              </Field>
            </div>
          </Section>

          <Section n="05" title="Tonläge" lede="Hur mejl, offerter och öppningsfraser ska låta, så att de känns som era egna.">
            <div className="grid gap-4 sm:grid-cols-3">
              <fieldset>
                <legend className="label">Tilltal</legend>
                <div className="mt-1.5 flex gap-1 rounded-xl bg-white/[0.04] p-1">
                  {(['du', 'ni'] as const).map((a) => (
                    <label key={a} className="profile-seg">
                      <input type="radio" name="tone.address" value={a} defaultChecked={profile.tone.address === a} className="sr-only" />
                      <span>{a === 'du' ? 'Du' : 'Ni'}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <Field label="Stil">
                <select name="tone.style" defaultValue={profile.tone.style} className="field">
                  <option value="personlig">Personlig</option>
                  <option value="saklig">Saklig</option>
                  <option value="formell">Formell</option>
                </select>
              </Field>
              <Field label="Avslutning i mejl">
                <input name="tone.signoff" defaultValue={profile.tone.signoff} className="field" />
              </Field>
              <Field label="Undvik" className="sm:col-span-3">
                <input name="tone.avoid" defaultValue={profile.tone.avoid} placeholder="Ord ni aldrig använder" className="field" />
              </Field>
              <Field label="Exempel på hur ni skriver till en kund" className="sm:col-span-3">
                <textarea name="tone.example" defaultValue={profile.tone.example} rows={3} className="field" />
              </Field>
            </div>
          </Section>
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <section className="card p-6">
          <p className="micro">Profilen</p>
          <p className="mt-2 text-[14px]" data-preview="progress" />
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
            <i className="block h-full bg-gold-soft shadow-[0_0_10px_rgb(233_216_166/.8)] transition-[width] duration-500" data-progress-bar />
          </div>
          <button type="button" data-profile-save className="btn mt-5 w-full">
            Spara profilen
          </button>
          <p className="profile-status mt-3 min-h-[18px] text-[12.5px]" data-profile-status aria-live="polite" />
        </section>

        <section className="card instr p-6">
          <p className="micro rule">Så låter det</p>
          <p className="mt-4 text-[14px] leading-relaxed" data-preview="opener" />
          <p className="mt-3 text-[13px] whitespace-pre-line text-muted" data-preview="signoff" />
        </section>

        <section className="card instr p-6">
          <p className="micro rule">Så räknas värdet</p>
          <p className="mt-3 text-[12.5px] text-muted">Kunden säger: ”Vi behöver sex användare till.”</p>
          <p className="mt-2 font-mono text-[13px] text-gold-soft" data-preview="value" />
        </section>

        <section className="card p-6">
          <p className="micro rule">Callmine lyssnar efter</p>
          <p className="mt-3 text-[13px] leading-relaxed text-muted" data-preview="signals" />
        </section>
      </aside>
    </div>
  )
}
