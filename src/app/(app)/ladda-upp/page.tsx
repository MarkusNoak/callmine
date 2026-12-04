import { connection } from 'next/server'
import { UploadZone } from '@/components/calls/upload-zone'
import { PageHead } from '@/components/ui/page-head'
import { isDemo } from '@/lib/data'

export default async function Upload() {
  await connection()
  return (
    <div className="max-w-3xl">
      <PageHead
        eyebrow="Ladda upp"
        title="Inspelningar utanför telefonin"
        lede="För inspelningar som inte kommer via telefonin. Varje fil transkriberas och analyseras, och leads hamnar i ringlistan."
      />
      {isDemo() ? (
        <p className="card p-5 text-sm text-muted">Uppladdning är avstängd i exempelläget.</p>
      ) : (
        <UploadZone />
      )}
    </div>
  )
}
