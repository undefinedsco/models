import { id, object, podTable, string, text, timestamp, uri } from '@undefineds.co/drizzle-solid'
import { DCTerms, UDFS } from './namespaces'

export const ProjectTrackStage = {
  PLANNED: 'planned',
  IN_PROGRESS: 'in_progress',
  REVIEW: 'review',
  DONE: 'done',
} as const

export const ProjectTrackStatus = {
  PENDING_DECISION: 'pending_decision',
  ACTIVE: 'active',
  BLOCKED: 'blocked',
  DONE: 'done',
  ARCHIVED: 'archived',
} as const

export const SessionHealth = {
  WARM: 'warm',
  STALE: 'stale',
  IDLE: 'idle',
} as const

export type ProjectTrackStageValue = (typeof ProjectTrackStage)[keyof typeof ProjectTrackStage]
export type ProjectTrackStatusValue = (typeof ProjectTrackStatus)[keyof typeof ProjectTrackStatus]
export type SessionHealthValue = (typeof SessionHealth)[keyof typeof SessionHealth]

/**
 * ProjectTrack resource stored at `/.data/project-tracks/{key}.ttl`.
 *
 * Tracks progress for any personal or team project (renovation, travel, study,
 * side project, software, etc.) using four generic stages (`planned`,
 * `in_progress`, `review`, `done`). Projects that want custom stage labels
 * can store them under `metadata.stageLabels`.
 */
export const projectTrackResource = podTable(
  'projectTrack',
  {
    id: id('id').default('{key}.ttl'),
    workspace: uri('workspace').predicate(UDFS.workspace).notNull(),
    title: string('title').predicate(DCTerms.title).notNull(),
    summary: text('summary').predicate(DCTerms.description),
    stage: string('stage').predicate(UDFS.trackStage).notNull().default(ProjectTrackStage.PLANNED),
    status: string('status').predicate(UDFS.status).notNull().default(ProjectTrackStatus.ACTIVE),
    tags: string('tags').array().predicate(UDFS.tags),
    ownerSessionRef: uri('ownerSessionRef').predicate(UDFS.ownerSessionRef),
    ownerSessionLabel: string('ownerSessionLabel').predicate(UDFS.ownerSessionLabel),
    ownerSessionHealth: string('ownerSessionHealth').predicate(UDFS.ownerSessionHealth),
    reviewerSessionRef: uri('reviewerSessionRef').predicate(UDFS.reviewerSessionRef),
    reviewerSessionLabel: string('reviewerSessionLabel').predicate(UDFS.reviewerSessionLabel),
    handoffSummary: text('handoffSummary').predicate(UDFS.handoffSummary),
    metadata: object('metadata').predicate(UDFS.metadata),
    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
  },
  {
    base: '/.data/project-tracks/',
    sparqlEndpoint: '/.data/project-tracks/-/sparql',
    type: UDFS.ProjectTrack,
    namespace: UDFS,
  },
)

// Compatibility alias. New model code should prefer `projectTrackResource`.
export const projectTrackTable = projectTrackResource

export type ProjectTrackRow = typeof projectTrackResource.$inferSelect
export type ProjectTrackInsert = typeof projectTrackResource.$inferInsert
export type ProjectTrackUpdate = typeof projectTrackResource.$inferUpdate
