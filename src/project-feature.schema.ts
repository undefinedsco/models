import { id, object, podTable, string, text, timestamp, uri } from '@undefineds.co/drizzle-solid'
import { DCTerms, UDFS } from './namespaces'

export const ProjectFeatureStage = {
  DESIGN: 'design',
  DEV: 'dev',
  VERIFY: 'verify',
  STAGING: 'staging',
  LIVE: 'live',
} as const

export const ProjectFeatureStatus = {
  PENDING_DECISION: 'pending_decision',
  ACTIVE: 'active',
  BLOCKED: 'blocked',
  LIVE: 'live',
  ARCHIVED: 'archived',
} as const

export const SessionHealth = {
  WARM: 'warm',
  STALE: 'stale',
  IDLE: 'idle',
} as const

export type ProjectFeatureStageValue = (typeof ProjectFeatureStage)[keyof typeof ProjectFeatureStage]
export type ProjectFeatureStatusValue = (typeof ProjectFeatureStatus)[keyof typeof ProjectFeatureStatus]
export type SessionHealthValue = (typeof SessionHealth)[keyof typeof SessionHealth]

/**
 * ProjectFeature resource stored at `/.data/project-features/{key}.ttl`.
 *
 * Tracks a feature's roadmap stage, lifecycle status, participating repos, and
 * SuperAgent Dev / Verifier session ownership and handoff metadata.
 */
export const projectFeatureResource = podTable(
  'projectFeature',
  {
    id: id('id').default('{key}.ttl'),
    workspace: uri('workspace').predicate(UDFS.workspace).notNull(),
    title: string('title').predicate(DCTerms.title).notNull(),
    summary: text('summary').predicate(DCTerms.description),
    stage: string('stage').predicate(UDFS.roadmapStage).notNull().default(ProjectFeatureStage.DESIGN),
    status: string('status').predicate(UDFS.status).notNull().default(ProjectFeatureStatus.ACTIVE),
    repos: string('repos').array().predicate(UDFS.repos),
    devSessionRef: uri('devSessionRef').predicate(UDFS.devSessionRef),
    devSessionLabel: string('devSessionLabel').predicate(UDFS.devSessionLabel),
    devSessionHealth: string('devSessionHealth').predicate(UDFS.devSessionHealth),
    verifierSessionRef: uri('verifierSessionRef').predicate(UDFS.verifierSessionRef),
    verifierSessionLabel: string('verifierSessionLabel').predicate(UDFS.verifierSessionLabel),
    handoffSummary: text('handoffSummary').predicate(UDFS.handoffSummary),
    metadata: object('metadata').predicate(UDFS.metadata),
    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
  },
  {
    base: '/.data/project-features/',
    sparqlEndpoint: '/.data/project-features/-/sparql',
    type: UDFS.ProjectFeature,
    namespace: UDFS,
  },
)

// Compatibility alias. New model code should prefer `projectFeatureResource`.
export const projectFeatureTable = projectFeatureResource

export type ProjectFeatureRow = typeof projectFeatureResource.$inferSelect
export type ProjectFeatureInsert = typeof projectFeatureResource.$inferInsert
export type ProjectFeatureUpdate = typeof projectFeatureResource.$inferUpdate
