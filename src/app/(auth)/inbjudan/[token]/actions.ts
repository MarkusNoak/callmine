'use server'

import { redirect } from 'next/navigation'
import { getSession, rememberOrg } from '@/lib/tenant'

export type AcceptState = { error?: string }

/** Går med i organisationen. Databasen kontrollerar att mejlen är den inbjudna. */
export async function acceptInvite(_prev: AcceptState, form: FormData): Promise<AcceptState> {
  const token = String(form.get('token') ?? '')
  const session = await getSession()
  if (!session?.user) redirect(`/logga-in?next=${encodeURIComponent(`/inbjudan/${token}`)}`)

  const { data, error } = await session.db.rpc('accept_invite', { invite_token: token })
  if (error || !data) return { error: error?.message ?? 'Inbjudan kunde inte tas emot.' }
  await rememberOrg(String(data))
  redirect('/')
}
