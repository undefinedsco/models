import { ODRL, UDFS } from './namespaces'

/**
 * Permission action IRIs for `grantResource.action` when a Worker acts on a
 * repository (`grantResource.target`). Only the vocabulary lives here; the
 * decision logic belongs to the runtime. `read` and `edit` use the ODRL common
 * vocabulary (`odrl:read`, `odrl:modify`); ODRL has no "run tests" action.
 */
export const WorkerAction = {
  READ: ODRL.term('read'),
  EDIT: ODRL.term('modify'),
  TEST: UDFS.testAction,
} as const

export type WorkerActionValue = (typeof WorkerAction)[keyof typeof WorkerAction]

export const WORKER_ACTIONS: readonly WorkerActionValue[] = Object.values(WorkerAction)
