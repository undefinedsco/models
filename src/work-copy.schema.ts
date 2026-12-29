import { id, podTable, string, timestamp, uri } from '@undefineds.co/drizzle-solid'
import { DCTerms, UDFS } from './namespaces'
import { repositoryResource } from './repository.schema'
import { taskResource } from './task.schema'

export const WorkCopyStatus = {
  PREPARING: 'preparing',
  READY: 'ready',
  CHANGES_SAVED: 'changes_saved',
  RECLAIMED: 'reclaimed',
  FAILED: 'failed',
} as const

export type WorkCopyStatusValue = (typeof WorkCopyStatus)[keyof typeof WorkCopyStatus]

/**
 * WorkCopy resource stored at `/.data/work-copies/{key}.ttl`.
 *
 * One task's working copy of a repository on one device. Lifecycle only: no
 * local path, source directory, prepare command or limit is stored; those are
 * device-local. Allowed status transitions are documented in
 * docs/agent-runtime-model.md; models holds no transition code.
 */
export const workCopyResource = podTable(
  'workCopy',
  {
    id: id('id').default('{key}.ttl'),
    task: uri('task').predicate(UDFS.task).notNull().link(taskResource),
    repository: uri('repository').predicate(UDFS.repository).notNull().link(repositoryResource),
    // Opaque device id (a runtime identifier, not a Pod link).
    device: string('device').predicate(UDFS.executionDevice).notNull(),
    // Same reference format as Run.runner, e.g. `acp:claude`.
    runner: string('runner').predicate(UDFS.runner),
    // Account actually used; user-chosen name, not a credential.
    accountLabel: string('accountLabel').predicate(UDFS.accountLabel),
    status: string('status').predicate(UDFS.status).notNull().default(WorkCopyStatus.PREPARING),
    baseRef: string('baseRef').predicate(UDFS.baseRef),
    // Commit SHA pinned when the copy was prepared.
    baseCommit: string('baseCommit').predicate(UDFS.baseCommit),
    // Short category code only (same vocabulary style as credential lastFailureCode).
    failureCode: string('failureCode').predicate(UDFS.lastFailureCode),
    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
    reclaimedAt: timestamp('reclaimedAt').predicate(UDFS.reclaimedAt),
  },
  {
    base: '/.data/work-copies/',
    sparqlEndpoint: '/.data/work-copies/-/sparql',
    type: UDFS.WorkCopy,
    namespace: UDFS,
  },
)

export type WorkCopyRow = typeof workCopyResource.$inferSelect
export type WorkCopyInsert = typeof workCopyResource.$inferInsert
export type WorkCopyUpdate = typeof workCopyResource.$inferUpdate
