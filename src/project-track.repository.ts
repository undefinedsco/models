import { eq } from '@undefineds.co/drizzle-solid'
import { definePodRepository } from './repository'
import {
  SessionHealth,
  projectTrackResource,
  type ProjectTrackInsert,
  type ProjectTrackRow,
  type ProjectTrackUpdate,
  type SessionHealthValue,
} from './project-track.schema'

export const MAX_PROJECT_TRACK_HISTORY_SESSIONS = 50

export interface ProjectTrackWhere extends Record<string, unknown> {
  workspace?: string
}

export interface ProjectTrackHistorySession {
  sessionRef: string
  role: 'owner' | 'reviewer'
  label: string | null
  archivedAt: string
  note: string | null
}

export interface ProjectTrackSessionState {
  ownerSessionRef?: string | null
  ownerSessionLabel?: string | null
  ownerSessionHealth?: string | null
  reviewerSessionRef?: string | null
  reviewerSessionLabel?: string | null
  handoffSummary?: string | null
  metadata?: Record<string, unknown> | null
  updatedAt?: Date | null
}

export interface RotateProjectTrackOwnerSessionInput {
  sessionRef: string
  label?: string | null
  health?: SessionHealthValue
  handoffSummary?: string | null
  note?: string | null
  now?: Date
}

export interface AssignProjectTrackReviewerSessionInput {
  sessionRef: string
  label?: string | null
  now?: Date
}

export const projectTrackRepository = definePodRepository<
  typeof projectTrackResource,
  ProjectTrackRow,
  ProjectTrackInsert,
  ProjectTrackUpdate,
  ProjectTrackWhere
>({
  namespace: 'project-track',
  resource: projectTrackResource,
  defaultSort: { field: 'updatedAt', direction: 'desc' },
  searchableFields: ['title', 'summary'],
  filter: ({ filters }) => filters?.workspace
    ? eq(projectTrackResource.workspace, filters.workspace)
    : undefined,
})

function cloneMetadata(metadata: Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return {}
  }
  const cloned: Record<string, unknown> = { ...metadata }
  if (Array.isArray(cloned.historySessions)) {
    cloned.historySessions = [...cloned.historySessions]
  }
  return cloned
}

function preserveMetadata(metadata: Record<string, unknown> | null | undefined): Record<string, unknown> | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null
  }
  return cloneMetadata(metadata)
}

function normalizeSessionRef(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) {
    throw new Error('Session ref must be a non-empty string')
  }
  return trimmed
}

function canonicalizeSessionRef(raw: string): string {
  const trimmed = raw.trim()
  try {
    return new URL(trimmed).href
  } catch {
    return trimmed
  }
}

function assertDistinctSessionRef(
  nextSessionRef: string,
  otherSessionRef: string | null | undefined,
  errorMessage: string,
): void {
  if (!otherSessionRef?.trim()) return
  if (canonicalizeSessionRef(nextSessionRef) === canonicalizeSessionRef(otherSessionRef)) {
    throw new Error(errorMessage)
  }
}

/**
 * Rotates a track's owner session immutably:
 * 1. Validates and trims `next.sessionRef`, then enforces `owner !== reviewer`
 *    using canonicalized URL comparison.
 * 2. Archives the previous `ownerSessionRef` (if any) into `metadata.historySessions`
 *    (capped at `MAX_PROJECT_TRACK_HISTORY_SESSIONS`).
 * 3. Updates owner session fields, preserves or replaces `handoffSummary`, and
 *    refreshes `updatedAt`.
 */
export function rotateProjectTrackOwnerSession<T extends ProjectTrackSessionState>(
  current: T,
  next: RotateProjectTrackOwnerSessionInput,
): Omit<T, 'ownerSessionRef' | 'ownerSessionLabel' | 'ownerSessionHealth' | 'handoffSummary' | 'metadata' | 'updatedAt'> & {
  ownerSessionRef: string
  ownerSessionLabel: string | null
  ownerSessionHealth: SessionHealthValue
  handoffSummary: string | null
  metadata: Record<string, unknown> | null
  updatedAt: Date
} {
  const nextSessionRef = normalizeSessionRef(next.sessionRef)
  assertDistinctSessionRef(
    nextSessionRef,
    current.reviewerSessionRef,
    `Owner session must be distinct from reviewer session: ${nextSessionRef}`,
  )

  const now = next.now ?? new Date()
  let nextMetadata: Record<string, unknown> | null = preserveMetadata(current.metadata)
  const previousOwnerSessionRef = current.ownerSessionRef?.trim()

  if (previousOwnerSessionRef) {
    const baseMetadata = cloneMetadata(current.metadata)
    const existingHistory = Array.isArray(baseMetadata.historySessions)
      ? baseMetadata.historySessions
      : []
    const archivedEntry: ProjectTrackHistorySession = {
      sessionRef: previousOwnerSessionRef,
      role: 'owner',
      label: current.ownerSessionLabel ?? null,
      archivedAt: now.toISOString(),
      note: next.note ?? null,
    }
    baseMetadata.historySessions = [...existingHistory, archivedEntry].slice(
      -MAX_PROJECT_TRACK_HISTORY_SESSIONS,
    )
    nextMetadata = baseMetadata
  }

  return {
    ...current,
    ownerSessionRef: nextSessionRef,
    ownerSessionLabel: next.label ?? null,
    ownerSessionHealth: next.health ?? SessionHealth.WARM,
    handoffSummary: next.handoffSummary !== undefined
      ? next.handoffSummary
      : (current.handoffSummary ?? null),
    metadata: nextMetadata,
    updatedAt: now,
  }
}

/**
 * Assigns a track's reviewer session immutably:
 * 1. Validates and trims `next.sessionRef`, then enforces `reviewer !== owner`
 *    using canonicalized URL comparison.
 * 2. Preserves existing `metadata`.
 * 3. Refreshes `updatedAt`.
 */
export function assignProjectTrackReviewerSession<T extends ProjectTrackSessionState>(
  current: T,
  next: AssignProjectTrackReviewerSessionInput,
): Omit<T, 'reviewerSessionRef' | 'reviewerSessionLabel' | 'metadata' | 'updatedAt'> & {
  reviewerSessionRef: string
  reviewerSessionLabel: string | null
  metadata: Record<string, unknown> | null
  updatedAt: Date
} {
  const nextSessionRef = normalizeSessionRef(next.sessionRef)
  assertDistinctSessionRef(
    nextSessionRef,
    current.ownerSessionRef,
    `Reviewer session must be distinct from owner session: ${nextSessionRef}`,
  )

  return {
    ...current,
    reviewerSessionRef: nextSessionRef,
    reviewerSessionLabel: next.label ?? null,
    metadata: preserveMetadata(current.metadata),
    updatedAt: next.now ?? new Date(),
  }
}
