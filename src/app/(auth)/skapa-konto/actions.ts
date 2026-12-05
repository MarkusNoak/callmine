'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getSession, rememberOrg } from '@/lib/tenant'

export type CreateOrgState = { error?: string }

const Name = z.string().trim().min(1).max(120)

/** Skapar organisationen. Den som skapar den blir administratör. */
export async function createOrg(_prev: CreateOrgState, form: FormData): Promise<CreateOrgState> {
  const session = await getSession()
  if (!session?.user) redirect('/logga-in')
  const name = Name.safeParse(form.get('name'))
  if (!name.success) return { error: 'Skriv företagets namn.' }

  const { data, error } = await session.db.rpc('create_org', { org_name: name.data })
  if (error || !data) {
    console.error('Organisationen kunde inte skapas:', error?.message)
    return { error: 'Kontot kunde inte skapas. Försök igen.' }
  }
  await rememberOrg(String(data))
  redirect('/kom-igang')
}
