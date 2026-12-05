'use client'

import { useActionState } from 'react'
import { createOrg, type CreateOrgState } from './actions'

export function CreateOrgForm() {
  const [state, action, pending] = useActionState<CreateOrgState, FormData>(createOrg, {})
  return (
    <form action={action}>
      <label className="block">
        <span className="micro">Företagets namn</span>
        <input name="name" required maxLength={120} autoComplete="organization" autoFocus placeholder="Nordvox AB" className="field mt-2" />
      </label>
      {state.error && <p className="mt-2 text-[13px] text-bad">{state.error}</p>}
      <button className="btn mt-5 w-full" disabled={pending}>
        {pending ? 'Skapar…' : 'Skapa konto'}
      </button>
    </form>
  )
}
