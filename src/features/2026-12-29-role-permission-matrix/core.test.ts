import { describe, expect, it } from 'vitest'
import { decide, explain, lineage, parentOptions, SAMPLE, setParent, setRule } from './core'

const ids = (roles: { id: string }[]) => roles.map((r) => r.id)

describe('decide', () => {
  it('uses a rule set on the role itself', () => {
    expect(decide(SAMPLE, 'editor', 'invoice.edit')).toMatchObject({ allowed: true, decidedBy: { id: 'editor' } })
  })

  it('inherits through several levels', () => {
    expect(decide(SAMPLE, 'manager', 'invoice.read')).toMatchObject({ allowed: true, decidedBy: { id: 'viewer' } })
  })

  it('denies when nothing matches', () => {
    expect(decide(SAMPLE, 'viewer', 'member.invite')).toMatchObject({ allowed: false, decidedBy: null })
  })

  it('lets a deny beat an allow in either direction', () => {
    expect(decide(SAMPLE, 'contractor', 'report.export').allowed).toBe(false)
    const denied = setRule(SAMPLE, 'viewer', 'invoice.edit', 'deny')
    expect(decide(denied, 'editor', 'invoice.edit')).toMatchObject({ allowed: false, decidedBy: { id: 'viewer' } })
  })

  it('does not leak a role’s rule to its parent or siblings', () => {
    expect(decide(SAMPLE, 'editor', 'report.export').allowed).toBe(true)
    expect(decide(SAMPLE, 'contractor', 'invoice.approve').allowed).toBe(false)
  })
})

describe('setRule', () => {
  it('clears a rule and leaves the original policy alone', () => {
    const next = setRule(SAMPLE, 'contractor', 'report.export', null)
    expect(decide(next, 'contractor', 'report.export').allowed).toBe(true)
    expect(decide(SAMPLE, 'contractor', 'report.export').allowed).toBe(false)
  })
})

describe('inheritance', () => {
  it('offers only parents that cannot create a loop', () => {
    expect(ids(parentOptions(SAMPLE, 'viewer'))).toEqual([])
    expect(ids(parentOptions(SAMPLE, 'manager'))).toEqual(['viewer', 'editor', 'contractor'])
  })

  it('refuses a loop', () => {
    expect(setParent(SAMPLE, 'viewer', 'manager')).toBe(SAMPLE)
    expect(setParent(SAMPLE, 'viewer', 'viewer')).toBe(SAMPLE)
  })

  it('changes what a role can do', () => {
    const next = setParent(SAMPLE, 'manager', null)
    expect(ids(lineage(next, 'manager'))).toEqual(['manager'])
    expect(decide(next, 'manager', 'invoice.read').allowed).toBe(false)
  })

  it('survives a loop in imported data', () => {
    const looped = { ...SAMPLE, roles: SAMPLE.roles.map((r) => (r.id === 'viewer' ? { ...r, parent: 'editor' } : r)) }
    expect(ids(lineage(looped, 'viewer'))).toEqual(['viewer', 'editor'])
  })
})

describe('explain', () => {
  it.each([
    ['editor', 'invoice.edit', 'Allowed, because Editor has its own rule.'],
    ['manager', 'invoice.read', 'Allowed, because Manager inherits a rule from Viewer.'],
    ['contractor', 'report.export', 'Denied, because Contractor has its own rule. A deny always beats an allow.'],
    ['viewer', 'member.invite', 'Denied, because Viewer has no rule for this.'],
    ['editor', 'member.invite', 'Denied, because neither Editor nor any role it inherits from has a rule for this.'],
  ])('%s, %s', (role, permission, sentence) => {
    expect(explain(SAMPLE, role, permission)).toBe(sentence)
  })
})
