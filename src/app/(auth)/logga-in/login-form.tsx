'use client'

import { useActionState } from 'react'
import { sendLoginLink, type LoginState } from './actions'

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLoginLink, {})

  if (state.sent) {
    return (
      <div aria-live="polite">
        <p className="text-[15px]">Kolla din inkorg.</p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          Vi skickade en inloggningslänk till {state.sent}. Öppna den i den här webbläsaren. Länken gäller en timme.
        </p>
      </div>
    )
  }

  return (
    <form action={action}>
      <input type="hidden" name="next" value={next} />
      <label className="block">
        <span className="micro">Mejl</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          autoFocus
          placeholder="namn@foretaget.se"
          className="field mt-2"
        />
      </label>
      {state.error && <p className="mt-2 text-[13px] text-bad">{state.error}</p>}
      <button className="btn mt-5 w-full" disabled={pending}>
        {pending ? 'Skickar…' : 'Skicka inloggningslänk'}
      </button>
    </form>
  )
}
