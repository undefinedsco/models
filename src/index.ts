// ============================================
// 命名空间和词汇表
// ============================================
export {
  UDFS,
  UDFS_NAMESPACE,
  // Standard vocabs
  SIOC,
  DCTerms,
  SCHEMA,
  RDF,
  RDFS,
  ACL,
  ODRL,
  OWL,
  FOAF,
  MEETING,
  AS,
  VCARD,
  WF,
  LDP,
} from "./namespaces";

// Wave A: centralized vocab objects (downstream should prefer these over ad-hoc namespaces)
export * from "./vocab";

// ============================================
// 核心业务模型
// ============================================

// Profile - 用户资料
export * from './profile'
export * from './profile.repository'
export * from './profile.schema'

// Contact - 联系人 (unified index for Solid users, external users, and AI agents)
export {
  ContactGender,
  contactResource,
  contactTable,
  ContactClass,
  ContactType,
  isAgentContact,
  isGroupContact,
  normalizeContactRdfTypes,
  normalizeContactGender,
  type ContactRow,
  type ContactInsert,
  type ContactRdfTypeInput,
  type ContactUpdate,
  type ContactClassValue,
  type ContactGenderValue,
  type ContactTypeValue,
} from './contact.schema'
export { contactRepository } from './contact.repository'

// Chat & Message - 聊天和消息
export {
  ChatStatus,
  chatResource,
  chatTable,
  type ChatMetadata,
  type ChatMemberRole,
  type ChatStatusType,
  type ChatRow,
  type ChatInsert,
  type ChatUpdate,
} from './chat.schema'
export { chatRepository } from './chat.repository'
export {
  buildChatTargetRef,
  extractChatIdFromChatRef,
  extractChatTargetRef,
  extractChatThreadRef,
  extractThreadIdFromThreadRef,
  resolveThreadChatId,
  toTimestamp,
  type ChatTargetRef,
  type ChatThreadRef,
} from './chat.utils'
export {
  buildModelResourceId,
  buildModelResourceIri,
  buildModelResourceIriForDatabase,
  resolveModelResourceIri,
  resolveModelResourceIriForDatabase,
  type ModelResourceTarget,
} from './resource-refs'
export {
  aiRuntimeRepository,
  buildAiRuntimeCredentialId,
  buildAiRuntimeCredentialIri,
  buildAiRuntimeCredentialTarget,
  getAiRuntimeProviderCredential,
  upsertAiRuntimeProviderCredential,
  type AiRuntimeCredentialDb,
  type AiRuntimeCredentialTargetInput,
  type AiRuntimeCredentialUpsertInput,
  type AiRuntimeDeployment,
} from './ai-runtime.repository'

export {
  ThreadStatus,
  threadResource,
  threadTable,
  type ThreadStatusType,
  type ThreadRow,
  type ThreadInsert,
  type ThreadUpdate,
} from './thread.schema'
export { threadRepository } from './thread.repository'

export {
  MessageRole,
  MessageStatus,
  messageResource,
  messageTable,
  type MessageRoleType,
  type MessageStatusType,
  type MessageRow,
  type MessageInsert,
  type MessageUpdate,
} from './message.schema'
export { messageRepository, type MessageListWhere } from './message.repository'

export {
  chatProjectContextResource,
  chatProjectMemoryResource,
  chatProjectContextResourceId,
  chatProjectMemoryResourceId,
  type ChatProjectContextRow,
  type ChatProjectContextInsert,
  type ChatProjectContextUpdate,
  type ChatProjectMemoryRow,
  type ChatProjectMemoryInsert,
  type ChatProjectMemoryUpdate,
} from './chat-project.schema'
export {
  chatProjectContextRepository,
  chatProjectMemoryRepository,
  emptyChatProjectContext,
  readChatProjectContext,
  writeChatProjectContext,
  reconcileChatProjectContext,
  type ReconcileChatProjectContextInput,
  type ChatProjectContextSnapshot,
  type ChatProjectMemoryEntry,
  type ChatProjectWhere,
} from './chat-project.repository'
export {
  conversationShareResource,
  conversationShareResourceId,
  type ConversationShareRow,
  type ConversationShareInsert,
  type ConversationShareUpdate,
} from './conversation-share.schema'
export {
  conversationShareRepository,
  removeConversationShare,
  markConversationShareRevoked,
  type ConversationShareWhere,
} from './conversation-share.repository'

export {
  ProjectTrackStage,
  ProjectTrackStatus,
  SessionHealth,
  projectTrackResource,
  projectTrackTable,
  type ProjectTrackStageValue,
  type ProjectTrackStatusValue,
  type SessionHealthValue,
  type ProjectTrackRow,
  type ProjectTrackInsert,
  type ProjectTrackUpdate,
} from './project-track.schema'
export {
  MAX_PROJECT_TRACK_HISTORY_SESSIONS,
  projectTrackRepository,
  rotateProjectTrackOwnerSession,
  assignProjectTrackReviewerSession,
  type ProjectTrackWhere,
  type ProjectTrackHistorySession,
  type ProjectTrackSessionState,
  type RotateProjectTrackOwnerSessionInput,
  type AssignProjectTrackReviewerSessionInput,
} from './project-track.repository'

export {
  repositoryResource,
  type RepositoryRow,
  type RepositoryInsert,
  type RepositoryUpdate,
} from './repository.schema'

export {
  WorkCopyStatus,
  workCopyResource,
  type WorkCopyStatusValue,
  type WorkCopyRow,
  type WorkCopyInsert,
  type WorkCopyUpdate,
} from './work-copy.schema'

export {
  SuperAgentAlignmentStatus,
  SuperAgentBindingRole,
  SuperAgentBindingStatus,
  superAgentBindingResource,
  superAgentBindingResourceId,
  superAgentBindingTable,
  type SuperAgentAlignmentStatusValue,
  type SuperAgentBindingInsert,
  type SuperAgentBindingRoleValue,
  type SuperAgentBindingRow,
  type SuperAgentBindingStatusValue,
  type SuperAgentBindingUpdate,
} from './superagent-binding.schema'
export { superAgentBindingRepository } from './superagent-binding.repository'

export { WorkerAction, WORKER_ACTIONS, type WorkerActionValue } from './worker-action'

export {
  TaskStatus,
  taskResource,
  taskTable,
  type TaskStatusType,
  type TaskRow,
  type TaskInsert,
  type TaskUpdate,
} from './task.schema'

export {
  ScheduleKind,
  ScheduleStatus,
  scheduleResource,
  scheduleTable,
  type ScheduleKindType,
  type ScheduleStatusType,
  type ScheduleRow,
  type ScheduleInsert,
  type ScheduleUpdate,
} from './schedule.schema'

export {
  AutomationRuleKind,
  AutomationRuleStatus,
  automationRuleResource,
  automationRuleTable,
  type AutomationRuleKindType,
  type AutomationRuleStatusType,
  type AutomationRuleRow,
  type AutomationRuleInsert,
  type AutomationRuleUpdate,
} from './automation-rule.schema'

export {
  DeliveryKind,
  DeliveryStatus,
  deliveryResource,
  deliveryTable,
  type DeliveryKindType,
  type DeliveryStatusType,
  type DeliveryRow,
  type DeliveryInsert,
  type DeliveryUpdate,
} from './delivery.schema'

export {
  EvidenceKind,
  evidenceResource,
  type EvidenceKindType,
  type EvidenceRow,
  type EvidenceInsert,
  type EvidenceUpdate,
} from './evidence.schema'

export {
  ReportKind,
  ReportOutcome,
  ReportStatus,
  reportResource,
  type ReportKindType,
  type ReportOutcomeType,
  type ReportStatusType,
  type ReportRow,
  type ReportInsert,
  type ReportUpdate,
} from './report.schema'

export {
  RunStatus,
  RunStepType,
  runResource,
  runStepResource,
  runTable,
  runStepTable,
  type RunStatusType,
  type RunStepTypeValue,
  type RunRow,
  type RunInsert,
  type RunUpdate,
  type RunStepRow,
  type RunStepInsert,
  type RunStepUpdate,
} from './run.schema'

export {
  acknowledgeSpecification,
  isSpecificationAcknowledged,
  observeSpecification,
  readRunSpecification,
  sameSpecificationVersion,
  type RunSpecification,
  type SpecificationVersion,
} from './specification-revision'

export {
  dateParts,
  parentDir,
  resourceKey,
  type DateInput,
  type DateParts,
} from './resource-id-defaults'

// Issue - user-facing work item that can be inspected through chat/thread
export {
  ideaResource,
  type IdeaStatus,
  type IdeaCommitment,
  type IdeaRow,
  type IdeaInsert,
  type IdeaUpdate,
} from './idea.schema'

export {
  issueResource,
  issueTable,
  type IssueStatus,
  type IssuePriority,
  type IssueRow,
  type IssueInsert,
  type IssueUpdate,
} from './issue.schema'
export { issueRepository } from './issue.repository'

// Message Block - 消息块类型系统 (Block-based Message System)
export {
  MessageBlockType,
  MessageBlockStatus,
  type BaseMessageBlock,
  type PlaceholderMessageBlock,
  type MainTextMessageBlock,
  type ThinkingMessageBlock,
  type ImageMessageBlock,
  type CodeMessageBlock,
  type ToolMessageBlock,
  type FileMessageBlock,
  type ErrorMessageBlock,
  type CitationMessageBlock,
  type MessageBlock,
  type MessageRichContent,
  createMessageBlock,
  isBlockType,
  parseMessageBlocks,
  serializeMessageBlocks,
} from './types/message-block'

// Wave A CP0: collaboration-related richContent block contracts
export {
  type ToolApprovalBlock,
  type ToolCallBlock,
  type TaskProgressBlock,
  type CollaborationRichBlock,
  type ToolRisk,
  type ToolApprovalStatus,
  type ToolCallStatus,
  type TaskProgressStepStatus,
} from "./types/collaboration-blocks";

// Wave A CP0: fixtures for downstream parallel development
export * from "./fixtures/contracts-chat-contact";

// Favorite - 收藏
export {
  favoriteResource,
  favoriteTable,
  type FavoriteRow,
  type FavoriteInsert,
  type FavoriteUpdate,
  // Starred Sync Hook
  createStarredSyncHook,
  registerDbForStarredSync,
  chatStarredSyncHook,
  threadStarredSyncHook,
  contactStarredSyncHook,
  chatSnapshotExtractor,
  threadSnapshotExtractor,
  contactSnapshotExtractor,
  type SnapshotExtractor,
  type StarredSyncConfig,
  type SourceModule,
} from './favorite'

// Capture - Secretary capture candidates and decision ledger
export {
  CaptureCandidateStatus,
  CaptureDecision,
  captureCandidateResource,
  captureEventResource,
  type CaptureCandidateStatusType,
  type CaptureConfidenceType,
  type CaptureDecisionType,
  type CaptureCandidateRow,
  type CaptureCandidateInsert,
  type CaptureCandidateUpdate,
  type CaptureEventRow,
  type CaptureEventInsert,
  type CaptureEventUpdate,
} from './capture.schema'
export {
  captureCandidateRepository,
  captureEventRepository,
  hasCaptureForSource,
  listCaptureEventsBySource,
  type CaptureCandidateListWhere,
  type CaptureDuplicateCheckInput,
  type CaptureEventListWhere,
  type CaptureEventSourceReadDatabase,
} from './capture.repository'

// Voiceprint - Private speaker voiceprints linked to contacts
export {
  VoiceprintStatus,
  voiceprintResource,
  isVoiceprintStatus,
  assertVoiceprintCommandAuthorization,
  validateVoiceprint,
  type VoiceprintStatusType,
  type VoiceprintRow,
  type VoiceprintInsert,
  type VoiceprintUpdate,
} from './voiceprint.schema'
export {
  voiceprintRepository,
  buildVoiceprintInsert,
  claimVoiceprintToContact,
  updateVoiceprint,
  revokeVoiceprint,
  type VoiceprintListWhere,
  type VoiceprintCrudDatabase,
  type ClaimVoiceprintInput,
} from './voiceprint.repository'

// Settings - 用户设置
export {
  settingsResource,
  settingsTable,
  SETTING_KEYS,
  type SettingKey,
  type SettingsRow,
  type SettingsInsert,
  type SettingsUpdate,
} from './settings'

// Agent - AI 助手配置
export {
  agentResource,
  agentTable,
  type AgentRow,
  type AgentInsert,
  type AgentUpdate,
} from './agent.schema'
export { agentRepository } from './agent.repository'

export {
  skillResource,
  skillTable,
  type SkillRow,
  type SkillInsert,
  type SkillUpdate,
} from './skill.schema'

export {
  DEFAULT_AGENT_PROVIDERS,
  type AgentProviderMetadata,
  type AgentModelOption,
} from './agent.providers'

// ============================================
// 其他模型
// ============================================

// Session - 会话管理
export {
  sessionResource,
  sessionTable,
  buildRuntimeSessionIri,
  extractSessionIdFromSessionRef,
  extractRuntimeSessionId,
  type SessionStatus,
  type SessionRow,
  type SessionInsert,
  type SessionUpdate,
} from './session'
export { sessionRepository } from './session.repository'

// Approval / Audit / Grant / Inbox Notification
export {
  approvalResource,
  approvalTable,
  extractApprovalIdFromApprovalRef,
  type ApprovalRow,
  type ApprovalInsert,
  type ApprovalUpdate,
} from './approval.schema'

export {
  claimApprovalRequest,
  decideApprovalRequest,
  type ApprovalDecisionRequest,
  type ApprovalDecisionResult,
  isApprovalStatusClaimable,
  type ApprovalClaimDatabase,
  type ApprovalClaimRequest,
  type ApprovalClaimResult,
  type ApprovalClaimStatus,
} from './approval.repository'
export {
  claimControlRequest,
  isControlRequestStatusClaimable,
  type ClaimableControlRequestRow,
  type ControlRequestClaimDatabase,
  type ControlRequestClaimOptions,
  type ControlRequestClaimResource,
  type ControlRequestClaimResult,
  type ControlRequestClaimRow,
  type ControlRequestClaimStatus,
  type ControlRequestClaimUpdate,
} from './control-request.repository'

export {
  auditResource,
  auditTable,
  extractAuditIdFromAuditRef,
  type AuditRow,
  type AuditInsert,
  type AuditUpdate,
} from './audit.schema'
export {
  buildAuditDetailRecord,
  buildAuditPresentation,
  createResolvedAuthTimestampsIndex,
  formatAuditActorRole,
  formatInboxStatusLabel,
  type AuditPresentation,
} from './audit.presentation'

export {
  grantResource,
  grantTable,
  type GrantRow,
  type GrantInsert,
  type GrantUpdate,
} from './grant.schema'

export {
  inboxNotificationResource,
  inboxNotificationTable,
  type InboxNotificationRow,
  type InboxNotificationInsert,
  type InboxNotificationUpdate,
} from './inbox-notification.schema'

export {
  InputRequestStatus,
  inputRequestResource,
  inputRequestTable,
  extractInputRequestIdFromInputRequestRef,
  type InputRequestStatusType,
  type InputRequestRow,
  type InputRequestInsert,
  type InputRequestUpdate,
} from './input-request.schema'
export {
  claimInputRequest,
  isInputRequestStatusClaimable,
  type InputRequestClaimDatabase,
  type InputRequestClaimRequest,
  type InputRequestClaimResult,
  type InputRequestClaimStatus,
} from './input-request.repository'

// Sidecar vocab + runtime contracts
export { ApprovalVocab, AuditVocab, GrantVocab, GrantReadVocab, InputRequestVocab, LegacyGrantVocab, InboxNotificationVocab } from './vocab/sidecar.vocab'
export * from './sidecar/sidecar-events'
export * from './sidecar/persistence-mapping'

// Knowledge Folder - 知识库文件夹
export {
  knowledgeFolderSchema,
  type KnowledgeFolderScope
} from './knowledge'

// Extension - 扩展
export { extensionSchema } from './extension'

// AI/Credential shared schema
export {
  apiKeyCredentialResource,
  apiKeyCredentialTable,
  CredentialSecretAlgorithm,
  CredentialStorageMode,
  credentialResource,
  credentialTable,
  oauthCredentialResource,
  oauthCredentialTable,
  ProviderAuthMode,
  type ApiKeyCredentialRow,
  type ApiKeyCredentialInsert,
  type ApiKeyCredentialUpdate,
  type CredentialSecretAlgorithmType,
  type CredentialStorageModeType,
  type CredentialRow,
  type CredentialInsert,
  type CredentialUpdate,
  type OAuthCredentialRow,
  type OAuthCredentialInsert,
  type OAuthCredentialUpdate,
  type ProviderAuthModeType,
} from "./credential.schema";

export {
  aiProviderResource,
  aiProviderTable,
  type AIProviderRow,
  type AIProviderInsert,
  type AIProviderUpdate,
} from "./ai-provider.schema";

export {
  aiConnectionModelSelectionResource,
  aiConnectionModelSelectionEntryResource,
  type AIConnectionModelSelectionRow,
  type AIConnectionModelSelectionInsert,
  type AIConnectionModelSelectionUpdate,
  type AIConnectionModelSelectionEntryRow,
  type AIConnectionModelSelectionEntryInsert,
  type AIConnectionModelSelectionEntryUpdate,
} from "./ai-connection-model-selection.schema";

export {
  aiModelSchema,
  aiModelResource,
  aiModelTable,
  chatModelSchema,
  chatModelResource,
  documentUnderstandingModelSchema,
  documentUnderstandingModelResource,
  embeddingModelSchema,
  embeddingModelResource,
  imageGenerationModelSchema,
  imageGenerationModelResource,
  rerankingModelSchema,
  rerankingModelResource,
  speechRecognitionModelSchema,
  speechRecognitionModelResource,
  speechSynthesisModelSchema,
  speechSynthesisModelResource,
  videoGenerationModelSchema,
  videoGenerationModelResource,
  type AIModelRow,
  type AIModelInsert,
  type AIModelUpdate,
  type ChatModelRow,
  type ChatModelInsert,
  type ChatModelUpdate,
  type EmbeddingModelRow,
  type EmbeddingModelInsert,
  type EmbeddingModelUpdate,
  type DocumentUnderstandingModelRow,
  type DocumentUnderstandingModelInsert,
  type DocumentUnderstandingModelUpdate,
  type RerankingModelRow,
  type RerankingModelInsert,
  type RerankingModelUpdate,
  type ImageGenerationModelRow,
  type ImageGenerationModelInsert,
  type ImageGenerationModelUpdate,
  type SpeechRecognitionModelRow,
  type SpeechRecognitionModelInsert,
  type SpeechRecognitionModelUpdate,
  type SpeechSynthesisModelRow,
  type SpeechSynthesisModelInsert,
  type SpeechSynthesisModelUpdate,
  type VideoGenerationModelRow,
  type VideoGenerationModelInsert,
  type VideoGenerationModelUpdate,
} from "./ai-model.schema";

export {
  AI_MODEL_CAPABILITY,
  AI_MODEL_CAPABILITIES,
  AI_MODEL_CLASS,
  AI_MODEL_CLASS_DEFAULT_CAPABILITY,
  AI_MODEL_MODALITIES,
  AI_MODEL_WORKLOAD_REQUIREMENT,
  filterAIModelCapabilityUris,
  filterAIModelCapabilities,
  filterAIModelModalities,
  isAIModelEligibleForWorkload,
  isAIModelCapability,
  isAIModelCapabilityUri,
  isAIModelModality,
  selectAIModelForWorkload,
  toAIModelCapabilityName,
  toAIModelCapabilityUri,
  toAIModelClassName,
  toAIModelClassUri,
  withAIModelClassDefaultCapabilities,
  type AIModelCapability,
  type AIModelCapabilityUri,
  type AIModelClass,
  type AIModelClassUri,
  type AIModelModality,
  type AIModelWorkload,
} from "./ai-model-vocab";

export {
  READER_CHUNK_POLICY_VERSION,
  READER_MARKDOWN_MEDIA_TYPE,
  READER_MATERIALIZATION_NOTE_KIND,
  READER_MATERIALIZATION_STATUSES,
  READER_NOTE_FRAGMENT,
  type ReaderMaterializationProvenance,
  type ReaderMaterializationStatus,
} from './reader-materialization'

export {
  agentStatusResource,
  agentStatusTable,
  aiConfigResource,
  aiConfigTable,
  indexedFileResource,
  indexedFileTable,
  vectorStoreResource,
  vectorStoreTable,
  type AgentStatusRow,
  type AgentStatusInsert,
  type AgentStatusUpdate,
  type AIConfigRow,
  type AIConfigInsert,
  type AIConfigUpdate as AIConfigResourceUpdate,
  type IndexedFileRow,
  type IndexedFileInsert,
  type IndexedFileUpdate,
  type VectorStoreRow,
  type VectorStoreInsert,
  type VectorStoreUpdate,
} from './ai-runtime.schema'

export {
  aiGatewayRepository,
  gatewayAccessKeyResource,
  gatewayAccessKeyTable,
  GatewayAccessKeyDeployment,
  quotaSnapshotResource,
  quotaSnapshotTable,
  QuotaSnapshotStatus,
  quotaSnapshotId,
  validateGatewayAccessKey,
  validateQuotaSnapshot,
  type FindFreshQuotaSnapshotInput,
  type FindLatestQuotaSnapshotInput,
  type GatewayAccessKeyDeploymentType,
  type QuotaSnapshotIdInput,
  type GatewayAccessKeyRow,
  type GatewayAccessKeyInsert,
  type GatewayAccessKeyUpdate,
  type QuotaSnapshotStatusType,
  type QuotaSnapshotUpsert,
  type QuotaSnapshotRow,
  type QuotaSnapshotInsert,
  type QuotaSnapshotUpdate,
} from './ai-gateway.schema'

export {
  aiConfigModelRef,
  aiConfigModelUri,
  aiConfigProviderRef,
  aiConfigProviderUri,
  aiConfigRepository,
  AIConfigRuntimeCapability,
  aiConfigSupportsRuntimeCapability,
  buildAIConfigDisconnectPlan,
  buildAIConfigMutationPlan,
  buildAIConfigProviderStateMap,
  getAIConfigDefaultBaseUrl,
  getDefaultAIConfigCredentialId,
  getAIConfigProviderCatalog,
  getAIConfigProviderFamilyIds,
  getAIConfigProviderCapabilities,
  getAIConfigProviderIdsForBackend,
  getAIConfigProviderMetadata,
  createAIConfigCredentialId,
  normalizeAIConfigProviderId,
  normalizeAIConfigModelId,
  normalizeAIConfigResourceId,
  sameAIConfigProviderFamily,
  selectAIConfigCredential,
  selectAIConfigCredentialForBackend,
  type AIConfigModel,
  type AIConfigRuntimeCapabilityType,
  type AIConfigBackendCredentialSelection,
  type AIConfigCredentialSelection,
  type AIConfigDisconnectPlan,
  type AIConfigMutationPlan,
  type AIConfigProviderCatalogEntry,
  type AIConfigProviderState,
  type AIConfigUpdate,
  type BuildAIConfigProviderStateMapOptions,
} from './ai-config'

export {
  applySolidComunicaPatches,
} from './comunica-patches'

export {
  PROTOCOL_METADATA_KEY,
  getProtocolMetadata,
  withProtocolMetadata,
  withoutProtocolProjectionKeys,
  type ProtocolMetadataRecord,
} from './protocol-metadata'

export {
  aiConnectionModelSelectionDescriptor,
  aiConnectionModelSelectionEntryDescriptor,
  aiModelDescriptor,
  aiProviderDescriptor,
  approvalDescriptor,
  automationRuleDescriptor,
  captureCandidateDescriptor,
  captureEventDescriptor,
  chatDescriptor,
  chatProjectContextDescriptor,
  chatProjectMemoryDescriptor,
  conversationShareDescriptor,
  contactDescriptor,
  credentialDescriptor,
  createPodModelDescriptorRegistry,
  createPodSchema,
  createPodStorage,
  definePodModelDescriptor,
  deliveryDescriptor,
  evidenceDescriptor,
  gatewayAccessKeyDescriptor,
  ideaDescriptor,
  inputRequestDescriptor,
  issueDescriptor,
  messageDescriptor,
  officialPodModelDescriptors,
  podSchema,
  quotaSnapshotDescriptor,
  reportDescriptor,
  runDescriptor,
  runStepDescriptor,
  scheduleDescriptor,
  sessionDescriptor,
  repositoryDescriptor,
  workCopyDescriptor,
  superAgentBindingDescriptor,
  taskDescriptor,
  threadDescriptor,
  type PodModelDescriptor,
  type PodModelDescriptorSource,
  type PodModelDescriptorTrustLevel,
  type PodModelDescriptorWithFields,
  type PodModelFieldDescriptor,
  type PodModelFieldReference,
  type PodModelFieldType,
  type PodModelMergePolicy,
  type PodSchemaClassEntry,
  type PodSchemaPredicateEntry,
  type PodSchemaSearchEntry,
  type PodStorageCommitResult,
  type PodStorageMutationPlan,
  type PodStorageValidationResult,
} from './pod-storage-descriptor'

export {
  createResourceRepositoryDescriptor,
  createRepositoryDescriptor,
  definePodRepository,
  initSolidResources,
  initSolidTables,
  type AnyPodResource,
  type AnyPodTable,
  type PodRepositoryDescriptor,
  type PodResourceRepositoryOptions,
  type RepositoryCacheOptions,
  type RepositoryInvalidations,
  type RepositoryScope,
  type SolidDatabase,
} from './repository'

// Import Job - 导入任务
export { importJobSchema } from './import'

// ============================================
// 数据库操作符 (统一出口)
// ============================================
export { eq, ne, and, or, drizzle } from '@undefineds.co/drizzle-solid'

// ============================================
// Schema registry
// ============================================
export { solidResources, solidSchema } from './schema'

// ============================================
// Discovery Service (发现服务)
// ============================================
export * from './discovery'

export * from './file-reader-notes'

export * from './file-reader-notes.schema'
