import { connection } from 'next/server'
import { AnalysisShow, AnalysisShowButton } from '@/components/calls/analysis-show'
import { UploadZone } from '@/components/calls/upload-zone'
import { PageHead } from '@/components/ui/page-head'
import { toShowData } from '@/lib/analysis-show-data'
import { isDemo } from '@/lib/data'
import { DEMO_CALLS } from '@/lib/demo'

export default async function Upload() {
  await connection()
  // Exemplet spelas upp helt i webbläsaren. Länken till leadet finns bara i exempelläget, där samtalet finns.
  const demo = toShowData(DEMO_CALLS[0], 'example', { link: isDemo() })
  return (
    <div className="max-w-3xl">
      <PageHead
        eyebrow="Ladda upp"
        title="Inspelningar utanför telefonin"
        lede="För inspelningar som inte kommer via telefonin. Varje fil transkriberas och analyseras, och leads hamnar i ringlistan."
      >
        <AnalysisShowButton />
      </PageHead>
      <div id="ladda-upp" className="scroll-mt-6">
        {isDemo() ? (
          <p className="card p-5 text-sm text-muted">Uppladdning är avstängd i exempelläget.</p>
        ) : (
          <UploadZone />
        )}
      </div>
      <AnalysisShow demo={demo} />
    </div>
  )
}
