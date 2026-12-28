import { describe, expect, it } from 'vitest'
import {
  DCTerms,
  MAX_PROJECT_FEATURE_HISTORY_SESSIONS,
  ProjectFeatureStage,
  ProjectFeatureStatus,
  SessionHealth,
  UDFS,
  assignProjectFeatureVerifierSession,
  projectFeatureRepository,
  projectFeatureResource,
  projectFeatureTable,
  rotateProjectFeatureDevSession,
  solidResources,
  solidSchema,
  type ProjectFeatureHistorySession,
  type ProjectFeatureRow,
  type ProjectFeatureUpdate,
} from '../src'

function columnsOf(resource: unknown): Record<string, any> {
  return ((resource as any)?._?.columns ?? (resource as any)?.columns) as Record<string, any>
}

function resourceConfigOf(resource: unknown): { namespace?: unknown } {
  return ((resource as any)?._?.config ?? (resource as any)?.config) as { namespace?: unknown }
}

function predicateOf(resource: unknown, field: string): string {
  const column = columnsOf(resource)[field] as { getPredicate?: (namespace?: unknown) => string }
  return column.getPredicate?.(resourceConfigOf(resource).namespace) ?? ''
}

function defaultOf(resource: unknown, field: string): unknown {
  const column = columnsOf(resource)[field] as { options?: { defaultValue?: unknown } }
  return column.options?.defaultValue
}

function featureRow(overrides: Partial<ProjectFeatureRow> = {}): ProjectFeatureRow {
  return {
    id: 'feat_roadmap.ttl',
    workspace: 'https://pod.example/.data/workspaces/xpod.ttl',
    title: 'ProjectFeature Roadmap',
    summary: 'Track roadmap stage and SuperAgent session ownership',
    stage: ProjectFeatureStage.DESIGN,
    status: ProjectFeatureStatus.ACTIVE,
    repos: ['undefinedsco/models'],
    devSessionRef: null,
    devSessionLabel: null,
    devSessionHealth: null,
    verifierSessionRef: null,
    verifierSessionLabel: null,
    handoffSummary: null,
    metadata: null,
    createdAt: new Date('2026-12-28T00:00:00.000Z'),
    updatedAt: new Date('2026-12-28T00:00:00.000Z'),
    ...overrides,
  } as ProjectFeatureRow
}

describe('projectFeature resource', () => {
  it('models project features under /.data/project-features/{key}.ttl and registers schema aliases', () => {
    expect(projectFeatureTable).toBe(projectFeatureResource)
    expect(solidResources.projectFeatureResource).toBe(projectFeatureResource)
    expect(solidSchema.projectFeatureTable).toBe(projectFeatureResource)
    expect(projectFeatureRepository.namespace).toBe('project-feature')
    expect(projectFeatureRepository.resourcePath).toBe('/.data/project-features/')
    expect(projectFeatureRepository.defaultSort).toEqual({ field: 'updatedAt', direction: 'desc' })
    expect(projectFeatureRepository.searchableFields).toEqual(['title', 'summary'])
    expect(projectFeatureResource.config.type).toBe(UDFS.ProjectFeature)
    expect(projectFeatureResource.config.base).toBe('/.data/project-features/')
    expect(projectFeatureResource.sparqlEndpoint).toBe('/.data/project-features/-/sparql')
    expect(projectFeatureResource.hasCustomTemplate()).toBe(false)
    expect(projectFeatureResource.buildId({ id: 'feat_roadmap' })).toBe('feat_roadmap.ttl')
    expect(projectFeatureResource.resolveUri('feat_roadmap.ttl')).toBe('/.data/project-features/feat_roadmap.ttl')
  })

  it('maps expected RDF predicates and default values', () => {
    expect(predicateOf(projectFeatureResource, 'workspace')).toBe(UDFS.workspace)
    expect(predicateOf(projectFeatureResource, 'title')).toBe(DCTerms.title)
    expect(predicateOf(projectFeatureResource, 'summary')).toBe(DCTerms.description)
    expect(predicateOf(projectFeatureResource, 'stage')).toBe(UDFS.roadmapStage)
    expect(predicateOf(projectFeatureResource, 'status')).toBe(UDFS.status)
    expect(predicateOf(projectFeatureResource, 'repos')).toBe(UDFS.repos)
    expect(predicateOf(projectFeatureResource, 'devSessionRef')).toBe(UDFS.devSessionRef)
    expect(predicateOf(projectFeatureResource, 'devSessionLabel')).toBe(UDFS.devSessionLabel)
    expect(predicateOf(projectFeatureResource, 'devSessionHealth')).toBe(UDFS.devSessionHealth)
    expect(predicateOf(projectFeatureResource, 'verifierSessionRef')).toBe(UDFS.verifierSessionRef)
    expect(predicateOf(projectFeatureResource, 'verifierSessionLabel')).toBe(UDFS.verifierSessionLabel)
    expect(predicateOf(projectFeatureResource, 'handoffSummary')).toBe(UDFS.handoffSummary)
    expect(predicateOf(projectFeatureResource, 'metadata')).toBe(UDFS.metadata)
    expect(predicateOf(projectFeatureResource, 'createdAt')).toBe(DCTerms.created)
    expect(predicateOf(projectFeatureResource, 'updatedAt')).toBe(DCTerms.modified)

    expect(defaultOf(projectFeatureResource, 'stage')).toBe(ProjectFeatureStage.DESIGN)
    expect(defaultOf(projectFeatureResource, 'status')).toBe(ProjectFeatureStatus.ACTIVE)
    expect(columnsOf(projectFeatureResource).repos.options.isArray).toBe(true)

    expect(ProjectFeatureStage).toEqual({
      DESIGN: 'design',
      DEV: 'dev',
      VERIFY: 'verify',
      STAGING: 'staging',
      LIVE: 'live',
    })
    expect(ProjectFeatureStatus).toEqual({
      PENDING_DECISION: 'pending_decision',
      ACTIVE: 'active',
      BLOCKED: 'blocked',
      LIVE: 'live',
      ARCHIVED: 'archived',
    })
    expect(SessionHealth).toEqual({
      WARM: 'warm',
      STALE: 'stale',
      IDLE: 'idle',
    })
  })

  it('archives previous dev session immutably and defaults health to warm on rotation', () => {
    const t1 = new Date('2026-12-28T01:00:00.000Z')
    const t2 = new Date('2026-12-28T02:00:00.000Z')
    const initialHistory: ProjectFeatureHistorySession[] = [
      {
        sessionRef: 'https://pod.example/.data/sessions/dev-0.ttl',
        role: 'dev',
        label: 'Dev 0',
        archivedAt: '2026-12-27T23:00:00.000Z',
        note: 'Initial spike',
      },
    ]
    const current = featureRow({
      devSessionRef: 'https://pod.example/.data/sessions/dev-1.ttl',
      devSessionLabel: 'Dev 1',
      devSessionHealth: SessionHealth.STALE,
      verifierSessionRef: 'https://pod.example/.data/sessions/verifier-1.ttl',
      verifierSessionLabel: 'Verifier 1',
      handoffSummary: 'Original handoff',
      metadata: {
        owner: 'superagent',
        historySessions: initialHistory,
      },
      updatedAt: t1,
    })

    const rotated = rotateProjectFeatureDevSession(current, {
      sessionRef: 'https://pod.example/.data/sessions/dev-2.ttl',
      label: 'Dev 2',
      note: 'Context window saturated',
      now: t2,
    })

    expect(rotated.devSessionRef).toBe('https://pod.example/.data/sessions/dev-2.ttl')
    expect(rotated.devSessionLabel).toBe('Dev 2')
    expect(rotated.devSessionHealth).toBe(SessionHealth.WARM)
    expect(rotated.handoffSummary).toBe('Original handoff')
    expect(rotated.updatedAt).toEqual(t2)

    const rotatedMeta = rotated.metadata as { owner: string; historySessions: ProjectFeatureHistorySession[] }
    expect(rotatedMeta.owner).toBe('superagent')
    expect(rotatedMeta.historySessions).toHaveLength(2)
    expect(rotatedMeta.historySessions[1]).toEqual({
      sessionRef: 'https://pod.example/.data/sessions/dev-1.ttl',
      role: 'dev',
      label: 'Dev 1',
      archivedAt: t2.toISOString(),
      note: 'Context window saturated',
    })

    // Original row and history array remain untouched
    expect(current.devSessionRef).toBe('https://pod.example/.data/sessions/dev-1.ttl')
    expect(current.updatedAt).toEqual(t1)
    expect(initialHistory).toHaveLength(1)
    expect(rotatedMeta.historySessions).not.toBe(initialHistory)
  })

  it('sets initial dev session without archiving null and updates handoffSummary/health when provided', () => {
    const now = new Date('2026-12-28T03:00:00.000Z')
    const current = featureRow({
      handoffSummary: 'Old summary',
      metadata: { tag: 'roadmap' },
    })

    const next = rotateProjectFeatureDevSession(current, {
      sessionRef: 'https://pod.example/.data/sessions/dev-1.ttl',
      health: SessionHealth.IDLE,
      handoffSummary: 'New summary',
      now,
    })

    expect(next.devSessionRef).toBe('https://pod.example/.data/sessions/dev-1.ttl')
    expect(next.devSessionLabel).toBeNull()
    expect(next.devSessionHealth).toBe(SessionHealth.IDLE)
    expect(next.handoffSummary).toBe('New summary')
    expect(next.metadata).toEqual({ tag: 'roadmap' })
    expect(next.metadata).not.toBe(current.metadata)
    expect(next.updatedAt).toEqual(now)
  })

  it('caps archived historySessions at MAX_PROJECT_FEATURE_HISTORY_SESSIONS', () => {
    const existingHistory: ProjectFeatureHistorySession[] = Array.from(
      { length: MAX_PROJECT_FEATURE_HISTORY_SESSIONS },
      (_, index) => ({
        sessionRef: `https://pod.example/.data/sessions/dev-${index}.ttl`,
        role: 'dev',
        label: `Dev ${index}`,
        archivedAt: '2026-12-28T00:00:00.000Z',
        note: null,
      }),
    )
    const current = featureRow({
      devSessionRef: 'https://pod.example/.data/sessions/dev-current.ttl',
      devSessionLabel: 'Current Dev',
      metadata: { historySessions: existingHistory },
    })

    const rotated = rotateProjectFeatureDevSession(current, {
      sessionRef: 'https://pod.example/.data/sessions/dev-next.ttl',
      label: 'Next Dev',
    })

    const rotatedHistory = (rotated.metadata as { historySessions: ProjectFeatureHistorySession[] }).historySessions
    expect(rotatedHistory).toHaveLength(MAX_PROJECT_FEATURE_HISTORY_SESSIONS)
    expect(rotatedHistory[0].sessionRef).toBe('https://pod.example/.data/sessions/dev-1.ttl')
    expect(rotatedHistory[rotatedHistory.length - 1].sessionRef).toBe(
      'https://pod.example/.data/sessions/dev-current.ttl',
    )
  })

  it('rejects rotating dev session to the active verifier session', () => {
    const verifierRef = 'https://pod.example/.data/sessions/verifier-1.ttl'
    const current = featureRow({
      devSessionRef: 'https://pod.example/.data/sessions/dev-1.ttl',
      verifierSessionRef: verifierRef,
    })

    expect(() => rotateProjectFeatureDevSession(current, {
      sessionRef: verifierRef,
      label: 'Conflicting',
    })).toThrow(/verifier/i)
    expect(() => rotateProjectFeatureDevSession(current, {
      sessionRef: `  ${verifierRef}  `,
    })).toThrow(/verifier/i)
    expect(() => rotateProjectFeatureDevSession(current, {
      sessionRef: 'HTTPS://POD.EXAMPLE:443/.data/sessions/verifier-1.ttl',
    })).toThrow(/verifier/i)
    expect(() => rotateProjectFeatureDevSession(current, {
      sessionRef: '',
    })).toThrow(/non-empty/i)
    expect(() => rotateProjectFeatureDevSession(current, {
      sessionRef: '   ',
    })).toThrow(/non-empty/i)
  })

  it('trims valid session refs before storing and produces ProjectFeatureUpdate-compatible results', () => {
    const now = new Date('2026-12-28T05:00:00.000Z')
    const current = featureRow()

    const rotated = rotateProjectFeatureDevSession(current, {
      sessionRef: '  https://pod.example/.data/sessions/dev-trimmed.ttl  ',
      label: 'Trimmed Dev',
      now,
    }) satisfies ProjectFeatureUpdate
    expect(rotated.devSessionRef).toBe('https://pod.example/.data/sessions/dev-trimmed.ttl')

    const assigned = assignProjectFeatureVerifierSession(rotated, {
      sessionRef: '  https://pod.example/.data/sessions/verifier-trimmed.ttl  ',
      label: 'Trimmed Verifier',
      now,
    }) satisfies ProjectFeatureUpdate
    expect(assigned.verifierSessionRef).toBe('https://pod.example/.data/sessions/verifier-trimmed.ttl')
  })

  it('assigns verifier session immutably while preserving metadata and enforcing Dev !== Verifier', () => {
    const t1 = new Date('2026-12-28T01:00:00.000Z')
    const t2 = new Date('2026-12-28T04:00:00.000Z')
    const devRef = 'https://pod.example/.data/sessions/dev-1.ttl'
    const history: ProjectFeatureHistorySession[] = [
      {
        sessionRef: 'https://pod.example/.data/sessions/dev-0.ttl',
        role: 'dev',
        label: 'Dev 0',
        archivedAt: '2026-12-28T00:00:00.000Z',
        note: null,
      },
    ]
    const current = featureRow({
      devSessionRef: devRef,
      metadata: {
        ticket: 'ROAD-1',
        historySessions: history,
      },
      updatedAt: t1,
    })

    expect(() => assignProjectFeatureVerifierSession(current, {
      sessionRef: devRef,
      label: 'Same as dev',
      now: t2,
    })).toThrow(/dev/i)
    expect(() => assignProjectFeatureVerifierSession(current, {
      sessionRef: `  ${devRef}  `,
    })).toThrow(/dev/i)
    expect(() => assignProjectFeatureVerifierSession(current, {
      sessionRef: 'HTTPS://POD.EXAMPLE:443/.data/sessions/dev-1.ttl',
    })).toThrow(/dev/i)
    expect(() => assignProjectFeatureVerifierSession(current, {
      sessionRef: '',
    })).toThrow(/non-empty/i)
    expect(() => assignProjectFeatureVerifierSession(current, {
      sessionRef: '   ',
    })).toThrow(/non-empty/i)

    const assigned = assignProjectFeatureVerifierSession(current, {
      sessionRef: 'https://pod.example/.data/sessions/verifier-1.ttl',
      label: 'Verifier 1',
      now: t2,
    })

    expect(assigned.verifierSessionRef).toBe('https://pod.example/.data/sessions/verifier-1.ttl')
    expect(assigned.verifierSessionLabel).toBe('Verifier 1')
    expect(assigned.updatedAt).toEqual(t2)
    expect(assigned.metadata).toEqual(current.metadata)
    expect(assigned.metadata).not.toBe(current.metadata)
    expect((assigned.metadata as { historySessions: ProjectFeatureHistorySession[] }).historySessions).not.toBe(history)
    expect(current.verifierSessionRef).toBeNull()
    expect(current.updatedAt).toEqual(t1)
  })
})
