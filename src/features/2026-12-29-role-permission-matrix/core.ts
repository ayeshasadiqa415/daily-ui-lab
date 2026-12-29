export type Effect = 'allow' | 'deny'

export interface Role {
  id: string
  name: string
  /** The role this one inherits from. */
  parent: string | null
}

export interface Permission {
  id: string
  name: string
}

export interface Policy {
  roles: Role[]
  permissions: Permission[]
  /** Rules set directly on a role, keyed by role id and then permission id. */
  rules: Record<string, Record<string, Effect>>
}

export interface Decision {
  allowed: boolean
  /** The role whose rule settled it, or null when no rule applies. */
  decidedBy: Role | null
  /** The role itself followed by its ancestors, with the rule each one sets. */
  trail: { role: Role; effect: Effect | null }[]
}

export const CHOICES: { label: string; value: Effect | null }[] = [
  { label: 'No rule', value: null },
  { label: 'Allow', value: 'allow' },
  { label: 'Deny', value: 'deny' },
]

export const SAMPLE: Policy = {
  roles: [
    { id: 'viewer', name: 'Viewer', parent: null },
    { id: 'editor', name: 'Editor', parent: 'viewer' },
    { id: 'manager', name: 'Manager', parent: 'editor' },
    { id: 'contractor', name: 'Contractor', parent: 'editor' },
  ],
  permissions: [
    { id: 'invoice.read', name: 'View invoices' },
    { id: 'invoice.edit', name: 'Edit invoices' },
    { id: 'invoice.approve', name: 'Approve invoices' },
    { id: 'report.export', name: 'Export reports' },
    { id: 'member.invite', name: 'Invite members' },
  ],
  rules: {
    viewer: { 'invoice.read': 'allow', 'report.export': 'allow' },
    editor: { 'invoice.edit': 'allow' },
    manager: { 'invoice.approve': 'allow', 'member.invite': 'allow' },
    contractor: { 'report.export': 'deny' },
  },
}

/** The role followed by everything it inherits from, nearest first. */
export function lineage(policy: Policy, roleId: string): Role[] {
  const chain: Role[] = []
  let role = policy.roles.find((r) => r.id === roleId)
  while (role && !chain.includes(role)) {
    chain.push(role)
    const { parent } = role
    role = policy.roles.find((r) => r.id === parent)
  }
  return chain
}

/** A deny anywhere in the lineage wins, then any allow. With no rule, access is denied. */
export function decide(policy: Policy, roleId: string, permissionId: string): Decision {
  const trail = lineage(policy, roleId).map((role) => ({
    role,
    effect: policy.rules[role.id]?.[permissionId] ?? null,
  }))
  const deciding = trail.find((s) => s.effect === 'deny') ?? trail.find((s) => s.effect === 'allow')
  return { allowed: deciding?.effect === 'allow', decidedBy: deciding?.role ?? null, trail }
}

export function setRule(policy: Policy, roleId: string, permissionId: string, effect: Effect | null): Policy {
  const roleRules = { ...policy.rules[roleId] }
  if (effect) roleRules[permissionId] = effect
  else delete roleRules[permissionId]
  return { ...policy, rules: { ...policy.rules, [roleId]: roleRules } }
}

/** Roles this one can inherit from without creating a loop. */
export function parentOptions(policy: Policy, roleId: string): Role[] {
  return policy.roles.filter((candidate) => !lineage(policy, candidate.id).some((r) => r.id === roleId))
}

export function setParent(policy: Policy, roleId: string, parent: string | null): Policy {
  if (parent !== null && !parentOptions(policy, roleId).some((r) => r.id === parent)) return policy
  return { ...policy, roles: policy.roles.map((r) => (r.id === roleId ? { ...r, parent } : r)) }
}

/** One sentence a person can act on. */
export function explain(policy: Policy, roleId: string, permissionId: string): string {
  const { allowed, decidedBy, trail } = decide(policy, roleId, permissionId)
  const role = trail[0].role
  if (!decidedBy) {
    return trail.length === 1
      ? `Denied, because ${role.name} has no rule for this.`
      : `Denied, because neither ${role.name} nor any role it inherits from has a rule for this.`
  }
  const verdict = allowed ? 'Allowed' : 'Denied'
  const source = decidedBy === role ? `${role.name} has its own rule` : `${role.name} inherits a rule from ${decidedBy.name}`
  const overruled = !allowed && trail.some((s) => s.effect === 'allow')
  return `${verdict}, because ${source}.${overruled ? ' A deny always beats an allow.' : ''}`
}
