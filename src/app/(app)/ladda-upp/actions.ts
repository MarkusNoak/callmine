'use server'

import { toShowData } from '@/lib/analysis-show-data'
import type { ShowData } from '@/lib/analysis-show'
import { getCall } from '@/lib/data'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Det färdiga resultatet för ett uppladdat samtal, så att showen kan spela upp det. */
export async function loadShowData(id: string): Promise<ShowData | null> {
  if (typeof id !== 'string' || !UUID.test(id)) return null
  const call = await getCall(id)
  if (!call || call.status !== 'done') return null
  return toShowData(call, 'real')
}
