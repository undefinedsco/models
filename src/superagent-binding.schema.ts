import { id, podTable, string, timestamp, uri } from '@undefineds.co/drizzle-solid'
import { DCTerms, UDFS } from './namespaces'

export const SuperAgentBindingRole = {
  SUPERAGENT: 'superagent',
} as const

export type SuperAgentBindingRoleValue = (typeof SuperAgentBindingRole)[keyof typeof SuperAgentBindingRole]

export const SuperAgentBindingStatus = {
  PROMOTED: 'promoted',
  DEMOTED: 'demoted',
} as const

export type SuperAgentBindingStatusValue = (typeof SuperAgentBindingStatus)[keyof typeof SuperAgentBindingStatus]

export const SuperAgentAlignmentStatus = {
  PENDING: 'pending',
  ALIGNED: 'aligned',
  QUEUED: 'queued',
  FAILED: 'failed',
} as const

export type SuperAgentAlignmentStatusValue = (typeof SuperAgentAlignmentStatus)[keyof typeof SuperAgentAlignmentStatus]

/**
 * Computes a deterministic, browser-safe, layout-only Pod resource ID (`{hash}.ttl`)
 * for a promoted host harness session key. Does NOT encode harness, device, or role
 * into the path segment (per modeling rules).
 */
export function superAgentBindingResourceId(sessionKey: string): string {
  const normalized = sessionKey.trim()
  if (!normalized) {
    throw new Error('sessionKey is required to derive a SuperAgentBinding resource ID')
  }
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  let h3 = 0x9e3779b9
  let h4 = 0x85ebca6b
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i)
    h1 ^= code
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= code ^ (i & 0xff)
    h2 = Math.imul(h2, 0x85ebca6b)
    h3 ^= code + ((i << 1) & 0xff)
    h3 = Math.imul(h3, 0xc2b2ae35)
    h4 ^= code ^ ((i * 31) & 0xff)
    h4 = Math.imul(h4, 0x27d4eb2f)
  }
  const hex = [h1, h2, h3, h4]
    .map((part) => (part >>> 0).toString(16).padStart(8, '0'))
    .join('')
  return `sa_${hex}.ttl`
}

/**
 * Authoritative Pod record for a host harness session promoted to SuperAgent.
 *
 * Storage location: `/.data/superagents/{key}.ttl`
 *
 * Scope boundary:
 * - Built-in LinX Assistant (`__secretary__`) is natively a SuperAgent and does not need a binding.
 * - Custom user assistants ("我的 AI") do not participate in promotion.
 * - Only resumable host harness sessions are promoted and Pod-aligned via this resource.
 */
export const superAgentBindingResource = podTable(
  'superagent_binding',
  {
    id: id('id').default('{key}.ttl'),
    owner: uri('owner').predicate(UDFS.owner).notNull(),
    sessionKey: string('sessionKey').predicate(UDFS.sourceKey).notNull(),
    harnessId: string('harnessId').predicate(UDFS.backend).notNull(),
    deviceId: string('deviceId').predicate(UDFS.appliedOn).notNull(),
    nativeSessionId: string('nativeSessionId').predicate(UDFS.externalId).notNull(),
    title: string('title').predicate(DCTerms.title),
    cwd: string('cwd').predicate(UDFS.localPath),
    role: string('role').predicate(UDFS.projectedRole).notNull().default(SuperAgentBindingRole.SUPERAGENT),
    status: string('status').predicate(UDFS.status).notNull().default(SuperAgentBindingStatus.PROMOTED),
    authorityRoot: uri('authorityRoot').predicate(UDFS.root).notNull(),
    roadmapUrl: uri('roadmapUrl').predicate(UDFS.targetResource),
    agentsDocUrl: uri('agentsDocUrl').predicate(UDFS.policyRef),
    skillsChecksum: string('skillsChecksum').predicate(UDFS.checksum),
    alignmentStatus: string('alignmentStatus').predicate(UDFS.syncStatus).notNull().default(SuperAgentAlignmentStatus.PENDING),
    alignmentError: string('alignmentError').predicate(UDFS.lastError),
    promotedAt: timestamp('promotedAt').predicate(UDFS.startedAt).notNull().defaultNow(),
    lastAlignedAt: timestamp('lastAlignedAt').predicate(UDFS.lastSyncedAt),
    demotedAt: timestamp('demotedAt').predicate(UDFS.revokedAt),
    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
  },
  {
    base: '/.data/superagents/',
    sparqlEndpoint: '/.data/superagents/-/sparql',
    type: UDFS.SuperAgentBinding,
    namespace: UDFS,
  },
)

export const superAgentBindingTable = superAgentBindingResource

export type SuperAgentBindingRow = typeof superAgentBindingResource.$inferSelect
export type SuperAgentBindingInsert = typeof superAgentBindingResource.$inferInsert
export type SuperAgentBindingUpdate = typeof superAgentBindingResource.$inferUpdate
