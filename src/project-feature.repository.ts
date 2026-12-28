import { eq } from '@undefineds.co/drizzle-solid'
import { definePodRepository } from './repository'
import {
  SessionHealth,
  projectFeatureResource,
  type ProjectFeatureInsert,
  type ProjectFeatureRow,
  type ProjectFeatureUpdate,
  type SessionHealthValue,
} from './project-feature.schema'

export const MAX_PROJECT_FEATURE_HISTORY_SESSIONS = 50

export interface ProjectFeatureWhere extends Record<string, unknown> {
  workspace?: string
}

export interface ProjectFeatureHistorySession {
  sessionRef: string
  role: 'dev' | 'verifier'
  label: string | null
  archivedAt: string
  note: string | null
}

export interface ProjectFeatureSessionState {
  devSessionRef?: string | null
  devSessionLabel?: string | null
  devSessionHealth?: string | null
  verifierSessionRef?: string | null
  verifierSessionLabel?: string | null
  handoffSummary?: string | null
  metadata?: Record<string, unknown> | null
  updatedAt?: Date | null
}

export interface RotateProjectFeatureDevSessionInput {
  sessionRef: string
  label?: string | null
  health?: SessionHealthValue
  handoffSummary?: string | null
  note?: string | null
  now?: Date
}

export interface AssignProjectFeatureVerifierSessionInput {
  sessionRef: string
  label?: string | null
  now?: Date
}

export const projectFeatureRepository = definePodRepository<
  typeof projectFeatureResource,
  ProjectFeatureRow,
  ProjectFeatureInsert,
  ProjectFeatureUpdate,
  ProjectFeatureWhere
>({
  namespace: 'project-feature',
  resource: projectFeatureResource,
  defaultSort: { field: 'updatedAt', direction: 'desc' },
  searchableFields: ['title', 'summary'],
  filter: ({ filters }) => filters?.workspace
    ? eq(projectFeatureResource.workspace, filters.workspace)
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
 * Rotates a feature's Dev session immutably:
 * 1. Validates and trims `next.sessionRef`, then enforces `Dev !== Verifier`
 *    using canonicalized URL comparison.
 * 2. Archives the previous `devSessionRef` (if any) into `metadata.historySessions`
 *    (capped at `MAX_PROJECT_FEATURE_HISTORY_SESSIONS`).
 * 3. Updates Dev session fields, preserves or replaces `handoffSummary`, and
 *    refreshes `updatedAt`.
 */
export function rotateProjectFeatureDevSession<T extends ProjectFeatureSessionState>(
  current: T,
  next: RotateProjectFeatureDevSessionInput,
): Omit<T, 'devSessionRef' | 'devSessionLabel' | 'devSessionHealth' | 'handoffSummary' | 'metadata' | 'updatedAt'> & {
  devSessionRef: string
  devSessionLabel: string | null
  devSessionHealth: SessionHealthValue
  handoffSummary: string | null
  metadata: Record<string, unknown> | null
  updatedAt: Date
} {
  const nextSessionRef = normalizeSessionRef(next.sessionRef)
  assertDistinctSessionRef(
    nextSessionRef,
    current.verifierSessionRef,
    `Dev session must be distinct from verifier session: ${nextSessionRef}`,
  )

  const now = next.now ?? new Date()
  let nextMetadata: Record<string, unknown> | null = preserveMetadata(current.metadata)
  const previousDevSessionRef = current.devSessionRef?.trim()

  if (previousDevSessionRef) {
    const baseMetadata = cloneMetadata(current.metadata)
    const existingHistory = Array.isArray(baseMetadata.historySessions)
      ? baseMetadata.historySessions
      : []
    const archivedEntry: ProjectFeatureHistorySession = {
      sessionRef: previousDevSessionRef,
      role: 'dev',
      label: current.devSessionLabel ?? null,
      archivedAt: now.toISOString(),
      note: next.note ?? null,
    }
    baseMetadata.historySessions = [...existingHistory, archivedEntry].slice(
      -MAX_PROJECT_FEATURE_HISTORY_SESSIONS,
    )
    nextMetadata = baseMetadata
  }

  return {
    ...current,
    devSessionRef: nextSessionRef,
    devSessionLabel: next.label ?? null,
    devSessionHealth: next.health ?? SessionHealth.WARM,
    handoffSummary: next.handoffSummary !== undefined
      ? next.handoffSummary
      : (current.handoffSummary ?? null),
    metadata: nextMetadata,
    updatedAt: now,
  }
}

/**
 * Assigns a feature's Verifier session immutably:
 * 1. Validates and trims `next.sessionRef`, then enforces `Verifier !== Dev`
 *    using canonicalized URL comparison.
 * 2. Preserves existing `metadata`.
 * 3. Refreshes `updatedAt`.
 */
export function assignProjectFeatureVerifierSession<T extends ProjectFeatureSessionState>(
  current: T,
  next: AssignProjectFeatureVerifierSessionInput,
): Omit<T, 'verifierSessionRef' | 'verifierSessionLabel' | 'metadata' | 'updatedAt'> & {
  verifierSessionRef: string
  verifierSessionLabel: string | null
  metadata: Record<string, unknown> | null
  updatedAt: Date
} {
  const nextSessionRef = normalizeSessionRef(next.sessionRef)
  assertDistinctSessionRef(
    nextSessionRef,
    current.devSessionRef,
    `Verifier session must be distinct from dev session: ${nextSessionRef}`,
  )

  return {
    ...current,
    verifierSessionRef: nextSessionRef,
    verifierSessionLabel: next.label ?? null,
    metadata: preserveMetadata(current.metadata),
    updatedAt: next.now ?? new Date(),
  }
}
