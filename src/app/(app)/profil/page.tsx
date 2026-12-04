import { connection } from 'next/server'
import { PageHead } from '@/components/ui/page-head'
import { ProfileEditor } from '@/components/profile/editor'
import { getBusinessProfile } from '@/lib/profile/store'

export default async function ProfilePage() {
  await connection()
  const profile = await getBusinessProfile()
  return (
    <div>
      <PageHead
        eyebrow="Verksamhetsprofil"
        title="Callmine, anpassad efter er"
        lede="Era produkter, priser, kunder och ert sätt att skriva. Analysen, värdena, mejlen och prospekteringen utgår från profilen."
      />
      <ProfileEditor profile={profile} />
    </div>
  )
}
