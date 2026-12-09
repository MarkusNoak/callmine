import 'server-only'
import { DEMO_CALLS } from '@/lib/demo'
import type { Audit } from './types'

/**
 * Exempelrevisionen i exempelläget: de analyserade exempelsamtalen som en
 * färdig revision. Allt är påhittat och märks "Exempel" i gränssnittet.
 */

export const DEMO_AUDIT_ID = 'demo-revision'
/** Delningslänken i exempelläget: /r/demo. */
export const DEMO_SHARE_TOKEN = 'demo'

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()

export function demoAudit(): Audit {
  return {
    id: DEMO_AUDIT_ID,
    name: 'Revision Wallgrens Måleri m.fl.',
    status: 'done',
    created_by: null,
    share_token: DEMO_SHARE_TOKEN,
    created_at: hoursAgo(3),
    finished_at: hoursAgo(2),
  }
}

/** Samtalen i exempelrevisionen: alla färdiganalyserade exempelsamtal. */
export const demoAuditCalls = () => DEMO_CALLS.filter((c) => c.status === 'done')

/** Filnamnen som uppladdningen simulerar i exempelläget. */
export const demoAuditFileNames = () => demoAuditCalls().map((c) => `${c.file_name}.mp3`)
