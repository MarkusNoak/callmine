'use client'

import { useSearchParams } from 'next/navigation'

/** Meddelandet när kunden kommer tillbaka från Stripe. */
export function CheckoutStatus() {
  const q = useSearchParams()
  if (q.get('klart'))
    return <p className="card mt-6 p-4 text-[14px] text-ok">Tack! Betalningen gick igenom. Vi hör av oss inom en arbetsdag för att koppla in er.</p>
  if (q.get('fel'))
    return <p className="card mt-6 p-4 text-[14px] text-bad">Betalningen kunde inte startas. Boka en demo så hjälper vi er igång.</p>
  return null
}
