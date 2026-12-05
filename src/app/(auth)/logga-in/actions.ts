'use server'

import { z } from 'zod'
import { appOrigin, safeNext } from '@/lib/auth'
import { createUserClient, isAuthConfigured } from '@/lib/supabase/server'

export type LoginState = { sent?: string; error?: string }

const Email = z.email().max(200)

/** Skickar en inloggningslänk till mejlen. Kontot skapas första gången. */
export async function sendLoginLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!isAuthConfigured()) return { error: 'Inloggningen är inte konfigurerad.' }
  const parsed = Email.safeParse(String(form.get('email') ?? '').trim().toLowerCase())
  if (!parsed.success) return { error: 'Skriv en giltig mejladress.' }
  const next = safeNext(form.get('next'))

  const supabase = await createUserClient()
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${await appOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  })
  if (error) {
    console.error('Inloggningslänken kunde inte skickas:', error.message)
    return { error: 'Länken kunde inte skickas. Vänta en minut och försök igen.' }
  }
  return { sent: parsed.data }
}
