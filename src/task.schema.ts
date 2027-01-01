import { id, object, podTable, string, text, timestamp, uri } from '@undefineds.co/drizzle-solid'
import { DCTerms, UDFS } from './namespaces'
import { repositoryResource } from './repository.schema'

export type TaskStatusType = 'open' | 'ready' | 'active' | 'blocked' | 'completed' | 'failed' | 'cancelled'

export const TaskStatus = {
  OPEN: 'open',
  READY: 'ready',
  ACTIVE: 'active',
  BLOCKED: 'blocked',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
} as const

/**
 * Task resource.
 *
 * Task is the durable executable work unit. It says what should be done; it
 * does not own scheduling, runner selection, runtime prompt projection, or one
 * concrete execution attempt.
 */
export const taskResource = podTable(
  'task',
  {
    id: id('id').default('index.ttl#{key}'),

    title: string('title').predicate(DCTerms.title),
    instruction: text('instruction').predicate(UDFS.instruction).notNull(),
    prompt: text('prompt').predicate(UDFS.prompt),

    issue: uri('issue').predicate(UDFS.issue).link('issue'),
    message: uri('message').predicate(UDFS.message),
    workspace: uri('workspace').predicate(UDFS.workspace).notNull(),

    // Source repository the task works in, plus where to start from. Optional:
    // tasks without a repository keep working. Local paths never appear here.
    repository: uri('repository').predicate(UDFS.repository).link(repositoryResource),
    // Baseline as the requester wrote it: a branch name or a commit SHA.
    baseRef: string('baseRef').predicate(UDFS.baseRef),
    // Account name the requester asked for (user-chosen, not a credential). The
    // account actually used is recorded on Session / WorkCopy; the pinned commit
    // lives on WorkCopy.
    accountLabel: string('accountLabel').predicate(UDFS.accountLabel),

    status: string('status').predicate(UDFS.status).notNull().default(TaskStatus.OPEN),
    priority: string('priority').predicate(UDFS.priority),
    dueAt: timestamp('dueAt').predicate(UDFS.dueAt),
    completedAt: timestamp('completedAt').predicate(UDFS.completedAt),
    notes: text('notes').predicate(DCTerms.description),
    assignedTo: uri('assignedTo').predicate(UDFS.assignedTo),
    source: uri('source').predicate(DCTerms.source),
    specification: uri('specification').predicate(UDFS.specification),
    workKey: string('workKey').predicate(UDFS.workKey),
    workDigest: string('workDigest').predicate(UDFS.workDigest),
    metadata: object('metadata').predicate(UDFS.metadata),

    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
  },
  {
    base: '/.data/task/',
    sparqlEndpoint: '/.data/task/-/sparql',
    type: UDFS.Task,
    namespace: UDFS,
  },
)

// Compatibility alias. New model code should prefer `taskResource`.
export const taskTable = taskResource

export type TaskRow = typeof taskResource.$inferSelect
export type TaskInsert = typeof taskResource.$inferInsert
export type TaskUpdate = typeof taskResource.$inferUpdate
