'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { appOrigin } from '@/lib/auth'
import { isDemo } from '@/lib/data'
import { isMailConfigured, sendMail } from '@/lib/mail'
import { getTenant } from '@/lib/tenant'

export type InviteState = { error?: string; email?: string; link?: string; sent?: boolean }

const Invite = z.object({
  email: z.email().max(200),
  role: z.enum(['admin', 'member']),
})

/** Administratörens organisation. RLS stoppar ändå andra, men felet blir tydligare här. */
async function admin() {
  const t = await getTenant()
  if (t.org.role !== 'admin') throw new Error('Bara administratörer kan ändra teamet.')
  return t
}

/** Bjuder in en kollega. Länken mejlas om Resend är kopplat, annars visas den för att kopieras. */
export async function inviteMember(_prev: InviteState, form: FormData): Promise<InviteState> {
  if (isDemo()) return { error: 'Exempelläget skickar inga inbjudningar.' }
  const parsed = Invite.safeParse({
    email: String(form.get('email') ?? '').trim().toLowerCase(),
    role: form.get('role') === 'admin' ? 'admin' : 'member',
  })
  if (!parsed.success) return { error: 'Skriv en giltig mejladress.' }
  const t = await admin()
  const { email, role } = parsed.data

  const { data: member } = await t.db.from('memberships').select('user_id').eq('org_id', t.org.id).eq('email', email).maybeSingle()
  if (member) return { error: `${email} är redan med i teamet.` }

  // En ny inbjudan ersätter en väntande till samma adress.
  await t.db.from('invites').delete().eq('org_id', t.org.id).eq('email', email).is('accepted_at', null)
  const { data: invite, error } = await t.db
    .from('invites')
    .insert({ org_id: t.org.id, email, role, invited_by: t.user.id })
    .select('token')
    .single()
  if (error || !invite) return { error: 'Inbjudan kunde inte sparas. Försök igen.' }

  const link = `${await appOrigin()}/inbjudan/${invite.token as string}`
  const sent =
    isMailConfigured() &&
    (await sendMail({
      to: email,
      subject: `Du är inbjuden till ${t.org.name} i Callmine`,
      text: [
        `${t.user.email ?? 'En kollega'} har bjudit in dig till ${t.org.name} i Callmine.`,
        '',
        `Gå med här: ${link}`,
        '',
        'Länken gäller i sju dagar. Logga in med den här mejladressen.',
      ].join('\n'),
    }))
  revalidatePath('/team')
  return { email, link, sent }
}

export async function revokeInvite(form: FormData) {
  if (isDemo()) return
  const t = await admin()
  await t.db.from('invites').delete().eq('org_id', t.org.id).eq('id', String(form.get('id') ?? ''))
  revalidatePath('/team')
}

export async function removeMember(form: FormData) {
  if (isDemo()) return
  const t = await admin()
  const userId = String(form.get('userId') ?? '')
  // Den egna platsen tas inte bort här, så att organisationen alltid har en administratör.
  if (!userId || userId === t.user.id) return
  await t.db.from('memberships').delete().eq('org_id', t.org.id).eq('user_id', userId)
  revalidatePath('/team')
}
