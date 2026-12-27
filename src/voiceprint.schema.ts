import { boolean, id, integer, podTable, real, string, text, timestamp, uri } from '@undefineds.co/drizzle-solid'
import { contactResource } from './contact.schema'
import { DCTerms, UDFS } from './namespaces'

export const VoiceprintStatus = {
  UNCLAIMED: 'unclaimed',
  CLAIMED: 'claimed',
  REVOKED: 'revoked',
} as const

export type VoiceprintStatusType = (typeof VoiceprintStatus)[keyof typeof VoiceprintStatus]

const VOICEPRINT_STATUSES = new Set<string>(Object.values(VoiceprintStatus))

/**
 * Private speaker voiceprint record stored at `/.data/voiceprints/{key}.ttl`.
 *
 * Resource ids express storage layout only (`{key}.ttl`); ownership, claim
 * status, and command authorization are modeled strictly as RDF properties.
 *
 * Authority invariant: `commandAuthorized: true` is permitted only when
 * `isOwner === true`.
 */
export const voiceprintResource = podTable(
  'voiceprint',
  {
    id: id('id').default('{key}.ttl'),

    contact: uri('contact').predicate(UDFS.hasContact).link(contactResource),
    isOwner: boolean('isOwner').predicate(UDFS.isOwner).notNull().default(false),
    commandAuthorized: boolean('commandAuthorized').predicate(UDFS.commandAuthorized).notNull().default(false),
    status: string('status').predicate(UDFS.status).notNull().default(VoiceprintStatus.UNCLAIMED),
    label: string('label').predicate(UDFS.label),

    modelId: string('modelId').predicate(UDFS.modelId).notNull(),
    embedding: text('embedding').predicate(UDFS.embedding),
    embeddingDim: integer('embeddingDim').predicate(UDFS.embeddingDim),
    embeddingHash: string('embeddingHash').predicate(UDFS.embeddingHash),
    sampleCount: integer('sampleCount').predicate(UDFS.sampleCount).notNull().default(1),
    confidence: real('confidence').predicate(UDFS.confidenceScore),

    lastMatchedAt: timestamp('lastMatchedAt').predicate(UDFS.lastMatchedAt),
    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
  },
  {
    base: '/.data/voiceprints/',
    sparqlEndpoint: '/.data/voiceprints/-/sparql',
    type: UDFS.Voiceprint,
    namespace: UDFS,
  },
)

export type VoiceprintRow = typeof voiceprintResource.$inferSelect
export type VoiceprintInsert = typeof voiceprintResource.$inferInsert
export type VoiceprintUpdate = typeof voiceprintResource.$inferUpdate

export function isVoiceprintStatus(value: unknown): value is VoiceprintStatusType {
  return typeof value === 'string' && VOICEPRINT_STATUSES.has(value)
}

/**
 * Enforces the voiceprint command authority contract: only the Pod owner's
 * voiceprint (`isOwner === true`) may carry `commandAuthorized: true`.
 */
export function assertVoiceprintCommandAuthorization(input: {
  isOwner?: boolean | null
  commandAuthorized?: boolean | null
}): void {
  if (input.commandAuthorized === true && input.isOwner !== true) {
    throw new Error('Voiceprint command authorization requires isOwner to be true')
  }
}

export function validateVoiceprint(input: {
  isOwner?: boolean | null
  commandAuthorized?: boolean | null
  status?: string | null
  modelId?: string | null
  embeddingDim?: number | null
  sampleCount?: number | null
  confidence?: number | null
}): void {
  assertVoiceprintCommandAuthorization(input)
  if (input.status !== undefined && input.status !== null && !isVoiceprintStatus(input.status)) {
    throw new Error(`Invalid voiceprint status: ${input.status}`)
  }
  if (input.modelId !== undefined && input.modelId !== null && !input.modelId.trim()) {
    throw new Error('Voiceprint modelId must be a non-empty string')
  }
  if (
    input.embeddingDim !== undefined
    && input.embeddingDim !== null
    && (!Number.isSafeInteger(input.embeddingDim) || input.embeddingDim <= 0)
  ) {
    throw new Error('Voiceprint embeddingDim must be a positive safe integer')
  }
  if (
    input.sampleCount !== undefined
    && input.sampleCount !== null
    && (!Number.isSafeInteger(input.sampleCount) || input.sampleCount < 1)
  ) {
    throw new Error('Voiceprint sampleCount must be a safe integer >= 1')
  }
  if (
    input.confidence !== undefined
    && input.confidence !== null
    && (typeof input.confidence !== 'number' || !Number.isFinite(input.confidence))
  ) {
    throw new Error('Voiceprint confidence must be a finite number')
  }
}
