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
  workCopyDescriptor,
  workCopyResource,
  WorkCopyStatus,
  type WorkCopyInsert,
  type WorkCopyRow,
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
      accountLabel: UDFS.accountLabel,
    }
    for (const [field, predicate] of Object.entries(expected)) {
      expect(predicateOf(taskResource, field)).toBe(predicate)
      expect(isRequired(taskResource, field)).toBe(false)
      expect((taskDescriptor.fields as any)[field].predicate).toBe(predicate)
      expect(taskDescriptor.writableFields).toContain(field)
    }
    expect(columnsOf(taskResource).baseCommit).toBeUndefined()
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
      accountLabel: 'company',
    }
    expect(legacyTask.repository).toBeUndefined()
    expect(legacySession.accountLabel).toBeUndefined()
    expect(repository.defaultBranch).toBeUndefined()
    expect(full.baseRef).toBe('main')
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

  describe('workCopy', () => {
    const expected = {
      task: UDFS.task,
      repository: UDFS.repository,
      device: UDFS.executionDevice,
      runner: UDFS.runner,
      accountLabel: UDFS.accountLabel,
      status: UDFS.status,
      baseRef: UDFS.baseRef,
      baseCommit: UDFS.baseCommit,
      failureCode: UDFS.lastFailureCode,
      reclaimedAt: UDFS.reclaimedAt,
    }

    it('is registered with predicates matching its descriptor', () => {
      expect((solidResources as any).workCopyResource).toBe(workCopyResource)
      expect(workCopyResource.resolveUri('c1.ttl')).toBe('/.data/work-copies/c1.ttl')
      for (const [field, predicate] of Object.entries(expected)) {
        expect(predicateOf(workCopyResource, field)).toBe(predicate)
        expect((workCopyDescriptor.fields as any)[field].predicate).toBe(predicate)
        expect(workCopyDescriptor.writableFields).toContain(field)
      }
    })

    it('requires only task, repository, device and status; the rest is optional', () => {
      const required = ['task', 'repository', 'device', 'status']
      for (const field of Object.keys(expected)) {
        expect(isRequired(workCopyResource, field), field).toBe(required.includes(field))
      }
      const minimal: WorkCopyInsert = {
        task: 'https://pod.example/.data/task/index.ttl#t1',
        repository: 'https://pod.example/.data/repositories/linx.ttl',
        device: 'device-1',
      }
      expect(minimal.runner).toBeUndefined()
      expect(minimal.baseCommit).toBeUndefined()
      expect(minimal.reclaimedAt).toBeUndefined()
      expect(columnsOf(workCopyResource).status.options?.defaultValue).toBe(WorkCopyStatus.PREPARING)
    })

    it('round-trips a full row through the typed shape', () => {
      const row = {
        id: 'c1.ttl',
        task: 'https://pod.example/.data/task/index.ttl#t1',
        repository: 'https://pod.example/.data/repositories/linx.ttl',
        device: 'device-1',
        runner: 'acp:claude',
        accountLabel: 'company',
        status: WorkCopyStatus.CHANGES_SAVED,
        baseRef: 'main',
        baseCommit: 'a'.repeat(40),
        failureCode: null,
        createdAt: new Date('2026-12-29T00:00:00Z'),
        updatedAt: new Date('2026-12-29T01:00:00Z'),
        reclaimedAt: null,
      } as WorkCopyRow
      const copy = JSON.parse(JSON.stringify(row))
      expect(copy).toMatchObject({ runner: 'acp:claude', baseCommit: 'a'.repeat(40), status: 'changes_saved' })
    })

    it('has exactly the five documented statuses', () => {
      expect(Object.values(WorkCopyStatus).sort()).toEqual(
        ['changes_saved', 'failed', 'preparing', 'ready', 'reclaimed'])
    })

    it('never models local paths or device limits', () => {
      for (const name of ['path', 'localPath', 'cwd', 'directory', 'sourceDir', 'prepareCommand', 'maxCopies', 'diskLimit', 'error']) {
        expect(columnsOf(workCopyResource)[name], name).toBeUndefined()
        expect((workCopyDescriptor.fields as any)[name], name).toBeUndefined()
      }
    })
  })
})
