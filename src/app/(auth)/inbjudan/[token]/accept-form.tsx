'use client'

import { useActionState } from 'react'
import { acceptInvite, type AcceptState } from './actions'

export function AcceptForm({ token, orgName }: { token: string; orgName: string }) {
  const [state, action, pending] = useActionState<AcceptState, FormData>(acceptInvite, {})
  return (
    <form action={action}>
      <input type="hidden" name="token" value={token} />
      {state.error && <p className="mb-3 text-[13px] text-bad">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>
        {pending ? 'Går med…' : `Gå med i ${orgName}`}
      </button>
    </form>
  )
}
