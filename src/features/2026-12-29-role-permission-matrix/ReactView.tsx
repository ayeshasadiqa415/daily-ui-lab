import { useId, useState } from 'react'
import { CHOICES, decide, explain, parentOptions, SAMPLE, setParent, setRule } from './core'
import './feature.css'

export default function ReactView() {
  const id = useId()
  const [policy, setPolicy] = useState(SAMPLE)
  const [selected, setSelected] = useState({ role: 'contractor', permission: 'report.export' })

  const role = policy.roles.find((r) => r.id === selected.role)!
  const permission = policy.permissions.find((p) => p.id === selected.permission)!
  const ownRule = policy.rules[role.id]?.[permission.id] ?? null

  return (
    <div className="rpm">
      <div className="rpm-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Permission</th>
              {policy.roles.map((r) => <th key={r.id} scope="col">{r.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {policy.permissions.map((p) => (
              <tr key={p.id}>
                <th scope="row">{p.name}</th>
                {policy.roles.map((r) => {
                  const { allowed, decidedBy } = decide(policy, r.id, p.id)
                  const own = decidedBy?.id === r.id
                  return (
                    <td key={r.id}>
                      <button
                        type="button"
                        className={`rpm-cell ${allowed ? 'rpm-yes' : 'rpm-no'} ${own ? 'rpm-own' : ''}`}
                        aria-pressed={r.id === role.id && p.id === permission.id}
                        aria-label={`${r.name}, ${p.name}: ${allowed ? 'allowed' : 'denied'}`}
                        onClick={() => setSelected({ role: r.id, permission: p.id })}
                      >
                        {allowed ? '✓' : '✕'}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="rpm-key">Filled cells are decided by the role’s own rule. Select a cell to see why.</p>

      <h3>{role.name}: {permission.name}</h3>
      <p className="rpm-why" aria-live="polite">{explain(policy, role.id, permission.id)}</p>

      <fieldset>
        <legend>Rule on {role.name}</legend>
        {CHOICES.map(({ label, value }) => (
          <label key={label}>
            <input
              type="radio"
              name={`${id}-rule`}
              checked={ownRule === value}
              onChange={() => setPolicy(setRule(policy, role.id, permission.id, value))}
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="rpm-row">
        <label>
          {role.name} inherits from
          <select value={role.parent ?? ''} onChange={(event) => setPolicy(setParent(policy, role.id, event.target.value || null))}>
            <option value="">No role</option>
            {parentOptions(policy, role.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <button type="button" className="rpm-reset" disabled={policy === SAMPLE} onClick={() => setPolicy(SAMPLE)}>
          Reset roles
        </button>
      </div>
    </div>
  )
}
