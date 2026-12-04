import { connection } from 'next/server'
import { listCalls } from '@/lib/data'
import { toNovaLeads } from '@/lib/nova/data'

/** Leadsen till morgonvyn. Bakom samma lösenord som resten av appen. */
export async function GET() {
  await connection()
  return Response.json({ leads: toNovaLeads(await listCalls()) })
}
