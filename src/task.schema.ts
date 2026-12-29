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
    // Commit SHA pinned when the working copy was prepared; written once.
    baseCommit: string('baseCommit').predicate(UDFS.baseCommit),
    // User-chosen account name (not a credential). Credentials stay on the device.
    accountLabel: string('accountLabel').predicate(UDFS.accountLabel),

    status: string('status').predicate(UDFS.status).notNull().default(TaskStatus.OPEN),
    priority: string('priority').predicate(UDFS.priority),
    dueAt: timestamp('dueAt').predicate(UDFS.dueAt),
    completedAt: timestamp('completedAt').predicate(UDFS.completedAt),
    notes: text('notes').predicate(DCTerms.description),
    assignedTo: uri('assignedTo').predicate(UDFS.assignedTo),
    source: uri('source').predicate(DCTerms.source),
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
