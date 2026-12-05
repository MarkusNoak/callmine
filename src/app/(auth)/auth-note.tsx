import Link from 'next/link'

/** Kort som visas när inloggningen inte används: exempelläget eller saknade nycklar. */
export function AuthUnavailable({ demo }: { demo: boolean }) {
  return (
    <div className="card p-7">
      <h1 className="text-[22px] tracking-[-0.02em]">{demo ? 'Exempelläget har ingen inloggning' : 'Inloggningen är inte konfigurerad'}</h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
        {demo ? (
          'Appen visar påhittad exempeldata, så alla kommer in utan konto.'
        ) : (
          <>
            Sätt <code>NEXT_PUBLIC_SUPABASE_URL</code> och <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> och starta om.
          </>
        )}
      </p>
      <Link href="/" className="btn mt-6">
        Till appen
      </Link>
    </div>
  )
}
