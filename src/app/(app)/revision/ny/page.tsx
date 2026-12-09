import { connection } from 'next/server'
import { BatchUpload } from '@/components/audit/batch-upload'
import { NotConfigured, PageHead } from '@/components/ui/page-head'
import { demoAuditFileNames } from '@/lib/audit/demo'
import { isDemo, isReady } from '@/lib/data'

export default async function NewAudit() {
  await connection()
  if (!isReady()) return <NotConfigured />
  const demo = isDemo()
  return (
    <div className="max-w-3xl">
      <PageHead
        eyebrow="Ny samtalsrevision"
        title="Skicka in samtalen"
        lede="Ge revisionen ett namn och släpp 30–50 inspelade säljsamtal. Varje samtal transkriberas och analyseras, två åt gången, och sedan räknas rapporten fram."
      />
      <BatchUpload demo={demo} demoFiles={demo ? demoAuditFileNames() : []} />
    </div>
  )
}
