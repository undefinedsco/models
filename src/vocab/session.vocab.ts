import { DCTerms, UDFS } from '../namespaces'

export const SessionVocab = {
  owner: UDFS.actor,
  chat: UDFS.conversation,
  thread: UDFS.inThread,
  status: UDFS.sessionStatus,
  tool: UDFS.sessionTool,
  tokenUsage: UDFS.tokenUsage,
  messages: UDFS.message,
  policy: UDFS.policy,
  policyVersion: UDFS.policyVersion,
  metadata: UDFS.metadata,
  nativeInventoryVersion: UDFS.term('nativeInventoryVersion'),
  nativeDevice: UDFS.term('nativeDevice'),
  nativeSessionId: UDFS.term('nativeSessionId'),
  nativeWorkspaceName: UDFS.term('nativeWorkspaceName'),
  nativeSubagent: UDFS.term('nativeSubagent'),
  createdAt: DCTerms.created,
  updatedAt: DCTerms.modified,
  archivedAt: UDFS.archivedAt,
} as const
