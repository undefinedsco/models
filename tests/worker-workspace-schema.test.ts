import { describe, expect, it } from 'vitest'
import {
  ODRL,
  UDFS,
  WORKER_ACTIONS,
  WorkerAction,
  repositoryResource,
  sessionDescriptor,
  sessionResource,
  solidResources,
  taskDescriptor,
  taskResource,
  type RepositoryInsert,
  type SessionInsert,
  type TaskInsert,
} from '../src'

function columnsOf(resource: unknown): Record<string, any> {
  return ((resource as any)?._?.columns ?? (resource as any)?.columns) as Record<string, any>
}

function predicateOf(resource: unknown, field: string): string {
  const namespace = ((resource as any)?._?.config ?? (resource as any)?.config)?.namespace
  return columnsOf(resource)[field].getPredicate?.(namespace) ?? ''
}

function isRequired(resource: unknown, field: string): boolean {
  return Boolean(columnsOf(resource)[field].options?.notNull)
}

describe('worker workspace schema', () => {
  it('registers a repository resource with an internal Pod subject', () => {
    expect((solidResources as any).repositoryResource).toBe(repositoryResource)
    expect(repositoryResource.buildId({ id: 'linx' })).toBe('linx.ttl')
    expect(repositoryResource.resolveUri('linx.ttl')).toBe('/.data/repositories/linx.ttl')
    expect(predicateOf(repositoryResource, 'defaultBranch')).toBe(UDFS.defaultBranch)
    expect(columnsOf(repositoryResource).localPath).toBeUndefined()
  })

  it('adds optional repository baseline and account fields to Task', () => {
    const expected = {
      repository: UDFS.repository,
      baseRef: UDFS.baseRef,
      baseCommit: UDFS.baseCommit,
      accountLabel: UDFS.accountLabel,
    }
    for (const [field, predicate] of Object.entries(expected)) {
      expect(predicateOf(taskResource, field)).toBe(predicate)
      expect(isRequired(taskResource, field)).toBe(false)
      expect((taskDescriptor.fields as any)[field].predicate).toBe(predicate)
      expect(taskDescriptor.writableFields).toContain(field)
    }
    // Local paths and device limits must never be modelled.
    for (const name of ['path', 'localPath', 'cwd', 'prepareCommand']) {
      expect(columnsOf(taskResource)[name]).toBeUndefined()
    }
  })

  it('reuses accountLabel and sessionTool on Session instead of adding parallel fields', () => {
    expect(predicateOf(sessionResource, 'accountLabel')).toBe(UDFS.accountLabel)
    expect(isRequired(sessionResource, 'accountLabel')).toBe(false)
    expect(predicateOf(sessionResource, 'tool')).toBe(UDFS.sessionTool)
    expect((sessionDescriptor.fields as any).accountLabel.predicate).toBe(UDFS.accountLabel)
    expect(sessionDescriptor.writableFields).toContain('accountLabel')
    expect(columnsOf(sessionResource).harness).toBeUndefined()
  })

  it('keeps old rows valid: new fields are optional on insert types', () => {
    const legacyTask: TaskInsert = { instruction: 'Fix it', workspace: 'https://pod.example/.data/workspaces/w/' }
    const legacySession: SessionInsert = { owner: 'https://pod.example/profile/card#me' }
    const repository: RepositoryInsert = { title: 'LinX' }
    const full: TaskInsert = {
      ...legacyTask,
      repository: 'https://pod.example/.data/repositories/linx.ttl',
      baseRef: 'main',
      baseCommit: 'a'.repeat(40),
      accountLabel: 'company',
    }
    expect(legacyTask.repository).toBeUndefined()
    expect(legacySession.accountLabel).toBeUndefined()
    expect(repository.defaultBranch).toBeUndefined()
    expect(full.baseCommit).toHaveLength(40)
    // Legacy ids are untouched by the new fields.
    expect(taskResource.buildId({ id: 'index.ttl#mine' })).toBe('index.ttl#mine')
  })

  it('defines read, edit and test as distinct action IRIs usable as grantResource.action', () => {
    expect(WorkerAction.READ).toBe(ODRL.term('read'))
    expect(WorkerAction.EDIT).toBe(ODRL.term('modify'))
    expect(WorkerAction.TEST).toBe(UDFS.testAction)
    expect(new Set(WORKER_ACTIONS).size).toBe(3)
    for (const action of WORKER_ACTIONS) expect(action).toMatch(/^https?:\/\//)
  })
})
