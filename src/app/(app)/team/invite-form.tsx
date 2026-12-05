'use client'

import { useActionState } from 'react'
import { CopyButton } from '@/components/ui/copy-button'
import { inviteMember, type InviteState } from './actions'

export function InviteForm({ locked }: { locked: boolean }) {
  const [state, action, pending] = useActionState<InviteState, FormData>(inviteMember, {})
  return (
    <div>
      <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1">
          <span className="micro">Mejl</span>
          <input name="email" type="email" required placeholder="kollega@foretaget.se" className="field mt-2" />
        </label>
        <label className="sm:w-40">
          <span className="micro">Roll</span>
          <select name="role" defaultValue="member" className="field mt-2">
            <option value="member">Medlem</option>
            <option value="admin">Administratör</option>
          </select>
        </label>
        <button className="btn" disabled={pending || locked}>
          {pending ? 'Bjuder in…' : 'Bjud in'}
        </button>
      </form>
      {state.error && <p className="mt-3 text-[13px] text-bad">{state.error}</p>}
      {state.link && (
        <div className="mt-4 text-[13px]" aria-live="polite">
          <p className="text-muted">
            {state.sent
              ? `Inbjudan är mejlad till ${state.email}. Länken finns också här:`
              : `Mejl är inte kopplat. Skicka länken till ${state.email} själv:`}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <input readOnly value={state.link} className="field flex-1 font-mono text-[12px]" onFocus={(e) => e.currentTarget.select()} />
            <CopyButton text={state.link} className="btn btn-ghost" />
          </div>
        </div>
      )}
    </div>
  )
}
