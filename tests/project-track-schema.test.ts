import { describe, expect, it } from 'vitest'
import {
  DCTerms,
  MAX_PROJECT_TRACK_HISTORY_SESSIONS,
  ProjectTrackStage,
  ProjectTrackStatus,
  SessionHealth,
  UDFS,
  assignProjectTrackReviewerSession,
  projectTrackRepository,
  projectTrackResource,
  projectTrackTable,
  rotateProjectTrackOwnerSession,
  solidResources,
  solidSchema,
  type ProjectTrackHistorySession,
  type ProjectTrackRow,
  type ProjectTrackUpdate,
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

function trackRow(overrides: Partial<ProjectTrackRow> = {}): ProjectTrackRow {
  return {
    id: 'track_kitchen.ttl',
    workspace: 'https://pod.example/.data/workspaces/home-renovation.ttl',
    title: 'Kitchen Cabinet Plan',
    summary: 'Compare quotes and confirm final layout',
    stage: ProjectTrackStage.PLANNED,
    status: ProjectTrackStatus.ACTIVE,
    tags: ['renovation', 'kitchen'],
    ownerSessionRef: null,
    ownerSessionLabel: null,
    ownerSessionHealth: null,
    reviewerSessionRef: null,
    reviewerSessionLabel: null,
    handoffSummary: null,
    metadata: null,
    createdAt: new Date('2026-12-28T00:00:00.000Z'),
    updatedAt: new Date('2026-12-28T00:00:00.000Z'),
    ...overrides,
  } as ProjectTrackRow
}

describe('projectTrack resource', () => {
  it('models project tracks under /.data/project-tracks/{key}.ttl and registers schema aliases', () => {
    expect(projectTrackTable).toBe(projectTrackResource)
    expect(solidResources.projectTrackResource).toBe(projectTrackResource)
    expect(solidSchema.projectTrackTable).toBe(projectTrackResource)
    expect(projectTrackRepository.namespace).toBe('project-track')
    expect(projectTrackRepository.resourcePath).toBe('/.data/project-tracks/')
    expect(projectTrackRepository.defaultSort).toEqual({ field: 'updatedAt', direction: 'desc' })
    expect(projectTrackRepository.searchableFields).toEqual(['title', 'summary'])
    expect(projectTrackResource.config.type).toBe(UDFS.ProjectTrack)
    expect(projectTrackResource.config.base).toBe('/.data/project-tracks/')
    expect(projectTrackResource.sparqlEndpoint).toBe('/.data/project-tracks/-/sparql')
    expect(projectTrackResource.hasCustomTemplate()).toBe(false)
    expect(projectTrackResource.buildId({ id: 'track_kitchen' })).toBe('track_kitchen.ttl')
    expect(projectTrackResource.resolveUri('track_kitchen.ttl')).toBe('/.data/project-tracks/track_kitchen.ttl')
  })

  it('maps expected RDF predicates and default values', () => {
    expect(predicateOf(projectTrackResource, 'workspace')).toBe(UDFS.workspace)
    expect(predicateOf(projectTrackResource, 'title')).toBe(DCTerms.title)
    expect(predicateOf(projectTrackResource, 'summary')).toBe(DCTerms.description)
    expect(predicateOf(projectTrackResource, 'stage')).toBe(UDFS.trackStage)
    expect(predicateOf(projectTrackResource, 'status')).toBe(UDFS.status)
    expect(predicateOf(projectTrackResource, 'tags')).toBe(UDFS.tags)
    expect(predicateOf(projectTrackResource, 'ownerSessionRef')).toBe(UDFS.ownerSessionRef)
    expect(predicateOf(projectTrackResource, 'ownerSessionLabel')).toBe(UDFS.ownerSessionLabel)
    expect(predicateOf(projectTrackResource, 'ownerSessionHealth')).toBe(UDFS.ownerSessionHealth)
    expect(predicateOf(projectTrackResource, 'reviewerSessionRef')).toBe(UDFS.reviewerSessionRef)
    expect(predicateOf(projectTrackResource, 'reviewerSessionLabel')).toBe(UDFS.reviewerSessionLabel)
    expect(predicateOf(projectTrackResource, 'handoffSummary')).toBe(UDFS.handoffSummary)
    expect(predicateOf(projectTrackResource, 'metadata')).toBe(UDFS.metadata)
    expect(predicateOf(projectTrackResource, 'createdAt')).toBe(DCTerms.created)
    expect(predicateOf(projectTrackResource, 'updatedAt')).toBe(DCTerms.modified)

    expect(defaultOf(projectTrackResource, 'stage')).toBe(ProjectTrackStage.PLANNED)
    expect(defaultOf(projectTrackResource, 'status')).toBe(ProjectTrackStatus.ACTIVE)
    expect(columnsOf(projectTrackResource).tags.options.isArray).toBe(true)

    expect(ProjectTrackStage).toEqual({
      PLANNED: 'planned',
      IN_PROGRESS: 'in_progress',
      REVIEW: 'review',
      DONE: 'done',
    })
    expect(ProjectTrackStatus).toEqual({
      PENDING_DECISION: 'pending_decision',
      ACTIVE: 'active',
      BLOCKED: 'blocked',
      DONE: 'done',
      ARCHIVED: 'archived',
    })
    expect(SessionHealth).toEqual({
      WARM: 'warm',
      STALE: 'stale',
      IDLE: 'idle',
    })
  })

  it('archives previous owner session immutably and defaults health to warm on rotation', () => {
    const t1 = new Date('2026-12-28T01:00:00.000Z')
    const t2 = new Date('2026-12-28T02:00:00.000Z')
    const initialHistory: ProjectTrackHistorySession[] = [
      {
        sessionRef: 'https://pod.example/.data/sessions/owner-0.ttl',
        role: 'owner',
        label: 'Planning Note 0',
        archivedAt: '2026-12-27T23:00:00.000Z',
        note: 'Initial brainstorm',
      },
    ]
    const current = trackRow({
      ownerSessionRef: 'https://pod.example/.data/sessions/owner-1.ttl',
      ownerSessionLabel: 'Owner 1',
      ownerSessionHealth: SessionHealth.STALE,
      reviewerSessionRef: 'https://pod.example/.data/sessions/reviewer-1.ttl',
      reviewerSessionLabel: 'Reviewer 1',
      handoffSummary: 'Original handoff',
      metadata: {
        stageLabels: { review: 'Pending confirmation' },
        historySessions: initialHistory,
      },
      updatedAt: t1,
    })

    const rotated = rotateProjectTrackOwnerSession(current, {
      sessionRef: 'https://pod.example/.data/sessions/owner-2.ttl',
      label: 'Owner 2',
      note: 'Continuing with fresh thread',
      now: t2,
    })

    expect(rotated.ownerSessionRef).toBe('https://pod.example/.data/sessions/owner-2.ttl')
    expect(rotated.ownerSessionLabel).toBe('Owner 2')
    expect(rotated.ownerSessionHealth).toBe(SessionHealth.WARM)
    expect(rotated.handoffSummary).toBe('Original handoff')
    expect(rotated.updatedAt).toEqual(t2)

    const rotatedMeta = rotated.metadata as {
      stageLabels: Record<string, string>
      historySessions: ProjectTrackHistorySession[]
    }
    expect(rotatedMeta.stageLabels).toEqual({ review: 'Pending confirmation' })
    expect(rotatedMeta.historySessions).toHaveLength(2)
    expect(rotatedMeta.historySessions[1]).toEqual({
      sessionRef: 'https://pod.example/.data/sessions/owner-1.ttl',
      role: 'owner',
      label: 'Owner 1',
      archivedAt: t2.toISOString(),
      note: 'Continuing with fresh thread',
    })

    // Original row and history array remain untouched
    expect(current.ownerSessionRef).toBe('https://pod.example/.data/sessions/owner-1.ttl')
    expect(current.updatedAt).toEqual(t1)
    expect(initialHistory).toHaveLength(1)
    expect(rotatedMeta.historySessions).not.toBe(initialHistory)
  })

  it('sets initial owner session without archiving null and updates handoffSummary/health when provided', () => {
    const now = new Date('2026-12-28T03:00:00.000Z')
    const current = trackRow({
      handoffSummary: 'Old summary',
      metadata: { category: 'home' },
    })

    const next = rotateProjectTrackOwnerSession(current, {
      sessionRef: 'https://pod.example/.data/sessions/owner-1.ttl',
      health: SessionHealth.IDLE,
      handoffSummary: 'New summary',
      now,
    })

    expect(next.ownerSessionRef).toBe('https://pod.example/.data/sessions/owner-1.ttl')
    expect(next.ownerSessionLabel).toBeNull()
    expect(next.ownerSessionHealth).toBe(SessionHealth.IDLE)
    expect(next.handoffSummary).toBe('New summary')
    expect(next.metadata).toEqual({ category: 'home' })
    expect(next.metadata).not.toBe(current.metadata)
    expect(next.updatedAt).toEqual(now)
  })

  it('caps archived historySessions at MAX_PROJECT_TRACK_HISTORY_SESSIONS', () => {
    const existingHistory: ProjectTrackHistorySession[] = Array.from(
      { length: MAX_PROJECT_TRACK_HISTORY_SESSIONS },
      (_, index) => ({
        sessionRef: `https://pod.example/.data/sessions/owner-${index}.ttl`,
        role: 'owner',
        label: `Owner ${index}`,
        archivedAt: '2026-12-28T00:00:00.000Z',
        note: null,
      }),
    )
    const current = trackRow({
      ownerSessionRef: 'https://pod.example/.data/sessions/owner-current.ttl',
      ownerSessionLabel: 'Current Owner',
      metadata: { historySessions: existingHistory },
    })

    const rotated = rotateProjectTrackOwnerSession(current, {
      sessionRef: 'https://pod.example/.data/sessions/owner-next.ttl',
      label: 'Next Owner',
    })

    const rotatedHistory = (rotated.metadata as { historySessions: ProjectTrackHistorySession[] }).historySessions
    expect(rotatedHistory).toHaveLength(MAX_PROJECT_TRACK_HISTORY_SESSIONS)
    expect(rotatedHistory[0].sessionRef).toBe('https://pod.example/.data/sessions/owner-1.ttl')
    expect(rotatedHistory[rotatedHistory.length - 1].sessionRef).toBe(
      'https://pod.example/.data/sessions/owner-current.ttl',
    )
  })

  it('rejects empty, whitespace, or reviewer-equivalent refs when rotating owner session', () => {
    const reviewerRef = 'https://pod.example/.data/sessions/reviewer-1.ttl'
    const current = trackRow({
      ownerSessionRef: 'https://pod.example/.data/sessions/owner-1.ttl',
      reviewerSessionRef: reviewerRef,
    })

    expect(() => rotateProjectTrackOwnerSession(current, {
      sessionRef: reviewerRef,
      label: 'Conflicting',
    })).toThrow(/reviewer/i)
    expect(() => rotateProjectTrackOwnerSession(current, {
      sessionRef: `  ${reviewerRef}  `,
    })).toThrow(/reviewer/i)
    expect(() => rotateProjectTrackOwnerSession(current, {
      sessionRef: 'HTTPS://POD.EXAMPLE:443/.data/sessions/reviewer-1.ttl',
    })).toThrow(/reviewer/i)
    expect(() => rotateProjectTrackOwnerSession(current, {
      sessionRef: '',
    })).toThrow(/non-empty/i)
    expect(() => rotateProjectTrackOwnerSession(current, {
      sessionRef: '   ',
    })).toThrow(/non-empty/i)
  })

  it('trims valid session refs before storing and produces ProjectTrackUpdate-compatible results', () => {
    const now = new Date('2026-12-28T05:00:00.000Z')
    const current = trackRow()

    const rotated = rotateProjectTrackOwnerSession(current, {
      sessionRef: '  https://pod.example/.data/sessions/owner-trimmed.ttl  ',
      label: 'Trimmed Owner',
      now,
    }) satisfies ProjectTrackUpdate
    expect(rotated.ownerSessionRef).toBe('https://pod.example/.data/sessions/owner-trimmed.ttl')

    const assigned = assignProjectTrackReviewerSession(rotated, {
      sessionRef: '  https://pod.example/.data/sessions/reviewer-trimmed.ttl  ',
      label: 'Trimmed Reviewer',
      now,
    }) satisfies ProjectTrackUpdate
    expect(assigned.reviewerSessionRef).toBe('https://pod.example/.data/sessions/reviewer-trimmed.ttl')
  })

  it('assigns reviewer session immutably while preserving metadata and enforcing owner !== reviewer', () => {
    const t1 = new Date('2026-12-28T01:00:00.000Z')
    const t2 = new Date('2026-12-28T04:00:00.000Z')
    const ownerRef = 'https://pod.example/.data/sessions/owner-1.ttl'
    const history: ProjectTrackHistorySession[] = [
      {
        sessionRef: 'https://pod.example/.data/sessions/owner-0.ttl',
        role: 'owner',
        label: 'Owner 0',
        archivedAt: '2026-12-28T00:00:00.000Z',
        note: null,
      },
    ]
    const current = trackRow({
      ownerSessionRef: ownerRef,
      metadata: {
        budget: 'medium',
        historySessions: history,
      },
      updatedAt: t1,
    })

    expect(() => assignProjectTrackReviewerSession(current, {
      sessionRef: ownerRef,
      label: 'Same as owner',
      now: t2,
    })).toThrow(/owner/i)
    expect(() => assignProjectTrackReviewerSession(current, {
      sessionRef: `  ${ownerRef}  `,
    })).toThrow(/owner/i)
    expect(() => assignProjectTrackReviewerSession(current, {
      sessionRef: 'HTTPS://POD.EXAMPLE:443/.data/sessions/owner-1.ttl',
    })).toThrow(/owner/i)
    expect(() => assignProjectTrackReviewerSession(current, {
      sessionRef: '',
    })).toThrow(/non-empty/i)
    expect(() => assignProjectTrackReviewerSession(current, {
      sessionRef: '   ',
    })).toThrow(/non-empty/i)

    const assigned = assignProjectTrackReviewerSession(current, {
      sessionRef: 'https://pod.example/.data/sessions/reviewer-1.ttl',
      label: 'Reviewer 1',
      now: t2,
    })

    expect(assigned.reviewerSessionRef).toBe('https://pod.example/.data/sessions/reviewer-1.ttl')
    expect(assigned.reviewerSessionLabel).toBe('Reviewer 1')
    expect(assigned.updatedAt).toEqual(t2)
    expect(assigned.metadata).toEqual(current.metadata)
    expect(assigned.metadata).not.toBe(current.metadata)
    expect((assigned.metadata as { historySessions: ProjectTrackHistorySession[] }).historySessions).not.toBe(history)
    expect(current.reviewerSessionRef).toBeNull()
    expect(current.updatedAt).toEqual(t1)
  })
})
