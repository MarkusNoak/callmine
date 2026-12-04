import type { Metadata } from 'next'
import { DemoPlayer, type DemoCall } from '@/components/site/demo-player'
import { DEMO_CALLS } from '@/lib/demo'

export const metadata: Metadata = {
  title: 'Callmine demo: se ett samtal analyseras',
  description: 'Följ ett säljsamtal i realtid medan Callmine hittar affären som nästan försvann.',
}

export default function Demo() {
  // Exempelsamtalet är påhittat och fungerar utan nycklar och databas.
  const c = DEMO_CALLS.find((x) => x.id === 'demo-peter')!
  const a = c.analysis!
  const call: DemoCall = {
    company: a.company ?? '',
    customer: a.customer_name ?? 'Kunden',
    seller: c.seller_name ?? 'Säljaren',
    sellerSpeaker: a.seller_speaker ?? 'speaker_0',
    duration: c.duration_seconds ?? 0,
    value: c.deal_value ?? 0,
    score: c.score ?? 0,
    turns: c.transcript ?? [],
    signals: a.signals,
    opener: a.suggested_opener ?? '',
    close: a.suggested_close ?? '',
  }
  return (
    <div className="pt-14">
      <p className="micro">Demo</p>
      <h1 className="display mt-4 max-w-[760px] text-[40px] leading-tight sm:text-[54px]">Ett vanligt samtal. En affär som nästan försvann.</h1>
      <p className="mt-4 max-w-[620px] text-[15px] leading-relaxed text-muted">
        Elin ringer en befintlig kund för en avstämning. Kunden ber om en offert, men samtalet slutar utan nästa steg. Se vad Callmine
        hittar, i tjugo sekunder.
      </p>
      <div className="mt-10">
        <DemoPlayer call={call} />
      </div>
    </div>
  )
}
