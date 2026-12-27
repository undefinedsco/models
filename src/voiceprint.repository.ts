import { and, eq, type QueryCondition } from '@undefineds.co/drizzle-solid'
import { definePodRepository } from './repository'
import {
  VoiceprintStatus,
  assertVoiceprintCommandAuthorization,
  validateVoiceprint,
  voiceprintResource,
  type VoiceprintInsert,
  type VoiceprintRow,
  type VoiceprintStatusType,
  type VoiceprintUpdate,
} from './voiceprint.schema'

export interface VoiceprintListWhere extends Record<string, unknown> {
  contact?: string | null
  isOwner?: boolean | null
  commandAuthorized?: boolean | null
  status?: VoiceprintStatusType | string | null
  modelId?: string | null
}

const exactFilterColumns = {
  contact: voiceprintResource.contact,
  isOwner: voiceprintResource.isOwner,
  commandAuthorized: voiceprintResource.commandAuthorized,
  status: voiceprintResource.status,
  modelId: voiceprintResource.modelId,
} as const

function exactFilter<
  TColumns extends Record<string, unknown>,
  TFilters extends Record<string, unknown>,
  TField extends keyof TColumns & keyof TFilters,
>(
  columns: TColumns,
  field: TField,
  value: TFilters[TField],
): QueryCondition | undefined {
  return value === undefined ? undefined : eq(columns[field] as never, value)
}

function voiceprintListFilter(where?: VoiceprintListWhere): QueryCondition | undefined {
  if (!where) return undefined
  const present = [
    exactFilter(exactFilterColumns, 'contact', where.contact),
    exactFilter(exactFilterColumns, 'isOwner', where.isOwner),
    exactFilter(exactFilterColumns, 'commandAuthorized', where.commandAuthorized),
    exactFilter(exactFilterColumns, 'status', where.status),
    exactFilter(exactFilterColumns, 'modelId', where.modelId),
  ].filter((filter): filter is QueryCondition => Boolean(filter))
  if (present.length === 0) return undefined
  return present.length === 1 ? present[0] : and(...present)
}

export const voiceprintRepository = definePodRepository<
  typeof voiceprintResource,
  VoiceprintRow,
  VoiceprintInsert,
  VoiceprintUpdate,
  VoiceprintListWhere
>({
  namespace: 'voiceprint',
  resource: voiceprintResource,
  searchableFields: ['label', 'modelId'],
  defaultSort: { field: 'updatedAt', direction: 'desc' },
  filter: ({ filters }) => voiceprintListFilter(filters),
})

export interface VoiceprintCrudDatabase {
  findById(resource: typeof voiceprintResource, id: string): Promise<VoiceprintRow | null>
  updateById(
    resource: typeof voiceprintResource,
    id: string,
    data: VoiceprintUpdate,
  ): Promise<VoiceprintRow | null>
}

export interface ClaimVoiceprintInput {
  id: string
  /** Target Contact resource URI/IRI. */
  contact: string
  isOwner?: boolean
  commandAuthorized?: boolean
  label?: string | null
  now?: Date
}

/**
 * Normalizes and validates values for inserting a new voiceprint record via
 * `drizzle-solid`, applying schema defaults and enforcing command authority.
 */
export function buildVoiceprintInsert(input: VoiceprintInsert): VoiceprintInsert {
  const now = new Date()
  const values: VoiceprintInsert = {
    ...input,
    isOwner: input.isOwner ?? false,
    commandAuthorized: input.commandAuthorized ?? false,
    status: input.status ?? VoiceprintStatus.UNCLAIMED,
    sampleCount: input.sampleCount ?? 1,
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
  }
  validateVoiceprint(values)
  return values
}

/**
 * Claims an existing voiceprint and links it to a `contactResource` via pure
 * `drizzle-solid` CRUD. Rejects `commandAuthorized: true` when the resulting
 * voiceprint is not an owner voiceprint.
 */
export async function claimVoiceprintToContact(
  db: VoiceprintCrudDatabase,
  input: ClaimVoiceprintInput,
): Promise<VoiceprintRow | null> {
  if (!input.contact.trim()) {
    throw new Error('Voiceprint contact URI is required when claiming')
  }
  const existing = await db.findById(voiceprintResource, input.id)
  if (!existing) return null

  const nextIsOwner = input.isOwner ?? existing.isOwner ?? false
  const nextCommandAuthorized = input.commandAuthorized ?? (nextIsOwner ? existing.commandAuthorized ?? false : false)
  assertVoiceprintCommandAuthorization({
    isOwner: nextIsOwner,
    commandAuthorized: nextCommandAuthorized,
  })

  const patch: VoiceprintUpdate = {
    contact: input.contact,
    status: VoiceprintStatus.CLAIMED,
    isOwner: nextIsOwner,
    commandAuthorized: nextCommandAuthorized,
    ...(input.label !== undefined ? { label: input.label } : {}),
    updatedAt: input.now ?? new Date(),
  }
  return db.updateById(voiceprintResource, input.id, patch)
}

/**
 * Updates a voiceprint via pure `drizzle-solid` CRUD while enforcing the
 * owner-only `commandAuthorized` invariant against the merged state.
 */
export async function updateVoiceprint(
  db: VoiceprintCrudDatabase,
  id: string,
  patch: VoiceprintUpdate,
  now = new Date(),
): Promise<VoiceprintRow | null> {
  const existing = await db.findById(voiceprintResource, id)
  if (!existing) return null

  const nextIsOwner = patch.isOwner ?? existing.isOwner ?? false
  const nextCommandAuthorized = patch.commandAuthorized ?? (nextIsOwner ? existing.commandAuthorized ?? false : false)
  validateVoiceprint({
    isOwner: nextIsOwner,
    commandAuthorized: nextCommandAuthorized,
    status: patch.status,
    modelId: patch.modelId,
    embeddingDim: patch.embeddingDim,
    sampleCount: patch.sampleCount,
    confidence: patch.confidence,
  })

  const nextPatch: VoiceprintUpdate = {
    ...patch,
    ...(patch.isOwner === false && patch.commandAuthorized === undefined ? { commandAuthorized: false } : {}),
    updatedAt: patch.updatedAt ?? now,
  }
  return db.updateById(voiceprintResource, id, nextPatch)
}

/**
 * Marks a voiceprint as revoked and clears command authorization.
 */
export async function revokeVoiceprint(
  db: VoiceprintCrudDatabase,
  id: string,
  now = new Date(),
): Promise<VoiceprintRow | null> {
  return db.updateById(voiceprintResource, id, {
    status: VoiceprintStatus.REVOKED,
    commandAuthorized: false,
    updatedAt: now,
  })
}
