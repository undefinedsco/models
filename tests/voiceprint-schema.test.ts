import { describe, expect, it } from 'vitest'
import {
  VoiceprintStatus,
  VoiceprintVocab,
  assertVoiceprintCommandAuthorization,
  buildVoiceprintInsert,
  captureCandidateResource,
  claimVoiceprintToContact,
  contactResource,
  revokeVoiceprint,
  solidResources,
  speechRecognitionModelResource,
  speechSynthesisModelResource,
  updateVoiceprint,
  validateVoiceprint,
  voiceprintRepository,
  voiceprintResource,
  DCTerms,
  UDFS,
  type VoiceprintCrudDatabase,
  type VoiceprintRow,
  type VoiceprintUpdate,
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

function createVoiceprintDb(initialRows: VoiceprintRow[]) {
  const rows = new Map(initialRows.map((row) => [row.id, { ...row }]))
  const updates: Array<{ id: string; patch: VoiceprintUpdate }> = []

  const db: VoiceprintCrudDatabase = {
    async findById(resource, id) {
      expect(resource).toBe(voiceprintResource)
      return rows.get(id) ?? null
    },
    async updateById(resource, id, data) {
      expect(resource).toBe(voiceprintResource)
      const existing = rows.get(id)
      if (!existing) return null
      updates.push({ id, patch: data })
      const updated = { ...existing, ...data } as VoiceprintRow
      rows.set(id, updated)
      return updated
    },
  }

  return { db, rows, updates }
}

function voiceprintRow(overrides: Partial<VoiceprintRow> = {}): VoiceprintRow {
  return {
    id: 'vp_1.ttl',
    contact: null,
    isOwner: false,
    commandAuthorized: false,
    status: VoiceprintStatus.UNCLAIMED,
    label: null,
    modelId: 'speaker-embed-v1',
    embedding: null,
    embeddingDim: 192,
    embeddingHash: 'sha256:abc123',
    sampleCount: 1,
    confidence: null,
    lastMatchedAt: null,
    createdAt: new Date('2026-06-16T00:00:00.000Z'),
    updatedAt: new Date('2026-06-16T00:00:00.000Z'),
    ...overrides,
  } as VoiceprintRow
}

describe('voiceprint resource', () => {
  it('models private voiceprints under /.data/voiceprints/{key}.ttl with layout-only ids', () => {
    expect(solidResources.voiceprintResource).toBe(voiceprintResource)
    expect(voiceprintRepository.namespace).toBe('voiceprint')
    expect(voiceprintRepository.resourcePath).toBe('/.data/voiceprints/')
    expect(voiceprintResource.config.type).toBe(UDFS.Voiceprint)
    expect(voiceprintResource.config.base).toBe('/.data/voiceprints/')
    expect(voiceprintResource.sparqlEndpoint).toBe('/.data/voiceprints/-/sparql')
    expect(voiceprintResource.hasCustomTemplate()).toBe(false)
    expect(voiceprintResource.buildId({ id: 'vp_1' })).toBe('vp_1.ttl')
    expect(voiceprintResource.resolveUri('vp_1.ttl')).toBe('/.data/voiceprints/vp_1.ttl')
  })

  it('maps vocab predicates and links contact to contactResource without clashing with capture confidence', () => {
    expect(predicateOf(voiceprintResource, 'contact')).toBe(VoiceprintVocab.contact)
    expect(VoiceprintVocab.contact).toBe(UDFS.hasContact)
    expect(columnsOf(voiceprintResource).contact.getLinkTable?.()).toBe(contactResource)
    expect(predicateOf(voiceprintResource, 'isOwner')).toBe(UDFS.isOwner)
    expect(predicateOf(voiceprintResource, 'commandAuthorized')).toBe(UDFS.commandAuthorized)
    expect(predicateOf(voiceprintResource, 'status')).toBe(UDFS.status)
    expect(predicateOf(voiceprintResource, 'label')).toBe(UDFS.label)
    expect(predicateOf(voiceprintResource, 'modelId')).toBe(UDFS.modelId)
    expect(predicateOf(voiceprintResource, 'embedding')).toBe(UDFS.embedding)
    expect(predicateOf(voiceprintResource, 'embeddingDim')).toBe(UDFS.embeddingDim)
    expect(predicateOf(voiceprintResource, 'embeddingHash')).toBe(UDFS.embeddingHash)
    expect(predicateOf(voiceprintResource, 'sampleCount')).toBe(UDFS.sampleCount)
    expect(predicateOf(voiceprintResource, 'confidence')).toBe(UDFS.confidenceScore)
    expect(predicateOf(voiceprintResource, 'confidence')).not.toBe(predicateOf(captureCandidateResource, 'confidence'))
    expect(predicateOf(voiceprintResource, 'lastMatchedAt')).toBe(UDFS.lastMatchedAt)
    expect(predicateOf(voiceprintResource, 'createdAt')).toBe(DCTerms.created)
    expect(predicateOf(voiceprintResource, 'updatedAt')).toBe(DCTerms.modified)
  })

  it('reuses existing speech and capture resources rather than duplicating them', () => {
    expect(solidResources.speechRecognitionModelResource).toBe(speechRecognitionModelResource)
    expect(solidResources.speechSynthesisModelResource).toBe(speechSynthesisModelResource)
    expect(solidResources.captureCandidateResource).toBe(captureCandidateResource)
  })

  it('defines safe defaults for unclaimed non-owner voiceprints', () => {
    expect(defaultOf(voiceprintResource, 'isOwner')).toBe(false)
    expect(defaultOf(voiceprintResource, 'commandAuthorized')).toBe(false)
    expect(defaultOf(voiceprintResource, 'status')).toBe(VoiceprintStatus.UNCLAIMED)
    expect(defaultOf(voiceprintResource, 'sampleCount')).toBe(1)

    const insert = buildVoiceprintInsert({
      id: 'vp_default.ttl',
      modelId: 'speaker-embed-v1',
      embedding: '[0.1, 0.2, 0.3]',
      embeddingDim: 3,
      embeddingHash: 'sha256:def456',
    })
    expect(insert.isOwner).toBe(false)
    expect(insert.commandAuthorized).toBe(false)
    expect(insert.status).toBe('unclaimed')
    expect(insert.sampleCount).toBe(1)
  })

  it('rejects commandAuthorized: true when isOwner is false', () => {
    expect(() => assertVoiceprintCommandAuthorization({ isOwner: false, commandAuthorized: true })).toThrow(
      /isOwner/,
    )
    expect(() => assertVoiceprintCommandAuthorization({ isOwner: undefined, commandAuthorized: true })).toThrow(
      /isOwner/,
    )
    expect(() => assertVoiceprintCommandAuthorization({ isOwner: true, commandAuthorized: true })).not.toThrow()
    expect(() => assertVoiceprintCommandAuthorization({ isOwner: false, commandAuthorized: false })).not.toThrow()

    expect(() => buildVoiceprintInsert({
      id: 'vp_bad.ttl',
      modelId: 'speaker-embed-v1',
      commandAuthorized: true,
    })).toThrow(/isOwner/)

    expect(() => validateVoiceprint({
      isOwner: false,
      commandAuthorized: true,
      status: VoiceprintStatus.CLAIMED,
    })).toThrow(/isOwner/)
  })

  it('validates status, modelId, embeddingDim, sampleCount, and confidence', () => {
    expect(() => validateVoiceprint({ status: 'unknown' })).toThrow(/status/)
    expect(() => validateVoiceprint({ modelId: '   ' })).toThrow(/modelId/)
    expect(() => validateVoiceprint({ embeddingDim: 0 })).toThrow(/embeddingDim/)
    expect(() => validateVoiceprint({ sampleCount: 0 })).toThrow(/sampleCount/)
    expect(() => validateVoiceprint({ confidence: Number.NaN })).toThrow(/confidence/)
    expect(() => validateVoiceprint({
      isOwner: true,
      commandAuthorized: true,
      status: VoiceprintStatus.CLAIMED,
      modelId: 'speaker-embed-v1',
      embeddingDim: 192,
      sampleCount: 3,
      confidence: 0.94,
    })).not.toThrow()
  })

  it('claims a voiceprint to a contactResource and enforces owner authority', async () => {
    const contactIri = 'https://pod.example/.data/contacts/person_1.ttl'
    const now = new Date('2026-06-17T08:00:00.000Z')
    const { db, updates } = createVoiceprintDb([voiceprintRow({ id: 'vp_1.ttl' })])

    await expect(claimVoiceprintToContact(db, {
      id: 'vp_1.ttl',
      contact: contactIri,
      commandAuthorized: true,
      now,
    })).rejects.toThrow(/isOwner/)
    expect(updates).toHaveLength(0)

    const claimedMember = await claimVoiceprintToContact(db, {
      id: 'vp_1.ttl',
      contact: contactIri,
      label: 'Guest Speaker',
      now,
    })
    expect(claimedMember).toMatchObject({
      id: 'vp_1.ttl',
      contact: contactIri,
      status: VoiceprintStatus.CLAIMED,
      isOwner: false,
      commandAuthorized: false,
      label: 'Guest Speaker',
      updatedAt: now,
    })

    const claimedOwner = await claimVoiceprintToContact(db, {
      id: 'vp_1.ttl',
      contact: contactIri,
      isOwner: true,
      commandAuthorized: true,
      now,
    })
    expect(claimedOwner).toMatchObject({
      contact: contactIri,
      status: VoiceprintStatus.CLAIMED,
      isOwner: true,
      commandAuthorized: true,
    })
  })

  it('returns null when claiming or updating a missing voiceprint', async () => {
    const { db } = createVoiceprintDb([])
    await expect(claimVoiceprintToContact(db, {
      id: 'missing.ttl',
      contact: 'https://pod.example/.data/contacts/person_1.ttl',
    })).resolves.toBeNull()
    await expect(updateVoiceprint(db, 'missing.ttl', { label: 'New' })).resolves.toBeNull()
  })

  it('enforces owner-only commandAuthorized on updates and clears it on demotion or revocation', async () => {
    const now = new Date('2026-06-18T10:00:00.000Z')
    const { db } = createVoiceprintDb([voiceprintRow({ id: 'vp_2.ttl' })])

    await expect(updateVoiceprint(db, 'vp_2.ttl', { commandAuthorized: true }, now)).rejects.toThrow(/isOwner/)

    const promoted = await updateVoiceprint(db, 'vp_2.ttl', {
      isOwner: true,
      commandAuthorized: true,
      sampleCount: 4,
      confidence: 0.91,
      lastMatchedAt: now,
    }, now)
    expect(promoted).toMatchObject({
      isOwner: true,
      commandAuthorized: true,
      sampleCount: 4,
      confidence: 0.91,
      lastMatchedAt: now,
    })

    await expect(updateVoiceprint(db, 'vp_2.ttl', {
      isOwner: false,
      commandAuthorized: true,
    }, now)).rejects.toThrow(/isOwner/)

    const demoted = await updateVoiceprint(db, 'vp_2.ttl', { isOwner: false }, now)
    expect(demoted).toMatchObject({
      isOwner: false,
      commandAuthorized: false,
    })

    const rePromoted = await updateVoiceprint(db, 'vp_2.ttl', {
      isOwner: true,
      commandAuthorized: true,
    }, now)
    expect(rePromoted?.commandAuthorized).toBe(true)

    const revoked = await revokeVoiceprint(db, 'vp_2.ttl', now)
    expect(revoked).toMatchObject({
      status: VoiceprintStatus.REVOKED,
      commandAuthorized: false,
      updatedAt: now,
    })
  })
})
