import { DCTerms, UDFS } from '../namespaces'

export const VoiceprintVocab = {
  contact: UDFS.hasContact,
  isOwner: UDFS.isOwner,
  commandAuthorized: UDFS.commandAuthorized,
  status: UDFS.status,
  label: UDFS.label,
  modelId: UDFS.modelId,
  embedding: UDFS.embedding,
  embeddingDim: UDFS.embeddingDim,
  embeddingHash: UDFS.embeddingHash,
  sampleCount: UDFS.sampleCount,
  confidence: UDFS.confidenceScore,
  lastMatchedAt: UDFS.lastMatchedAt,
  createdAt: DCTerms.created,
  updatedAt: DCTerms.modified,
} as const
