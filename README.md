# LinX Models

`@undefineds.co/models` is the shared Solid Pod data model contract for LinX
apps, desktop, CLI, sidecars, and future workers.

Application shells should use these schemas, repositories, and helpers directly.
Do not duplicate shared predicates, subject templates, Turtle serializers,
resource state machines, or cross-app use-case logic in `apps/*`.

## Package

```bash
yarn workspace @undefineds.co/models build
yarn workspace @undefineds.co/models test
```

Release is tag-driven through GitHub Actions. See
[`docs/RELEASE.md`](docs/RELEASE.md); do not use local `npm publish` as the
normal release path.

```ts
import {
  UDFS,
  agentResource,
  aiModelResource,
  aiProviderResource,
  chatResource,
  contactResource,
  credentialResource,
  messageResource,
  selectAIConfigCredential,
  threadResource,
} from '@undefineds.co/models'
```

## Pi Package

`@undefineds.co/models` is also a Pi package. It exposes the shared
`solid-modeling` skill through the package manifest, so Pi users can install it
from npm or git:

```bash
pi install npm:@undefineds.co/models
```

After installation, Pi can load the skill from `skills/solid-modeling/SKILL.md`.

## Namespaces

LinX-owned predicates and classes use the company namespace:

```text
https://undefineds.co/ns#
```

Use `udfs:` terms in models-level RDF contracts.

## Core Runtime Semantics

The shared chat/runtime model is:

```text
Chat       = who or what the user is talking with
Task       = executable work surface parallel to Chat
Thread     = concrete timeline/place/runtime context under one parent surface
Message    = communication item in a Chat and optionally a Thread
Run        = one Agent runtime execution attempt bound to Thread + Workspace
Session    = lightweight runtime/collaboration lifecycle projection for a Thread
Agent      = executable capability root with its own home/config filesystem
Workspace  = concrete working code area/worktree metadata
Repository = durable source-control metadata, not the working directory
```

Detailed Agent-centered runtime, Repository/Workspace, branch/ref, Agent home,
and Session binding rules live in:

- [`docs/agent-runtime-model.md`](docs/agent-runtime-model.md)

## Agent vs AI Config

`agentResource` and `ai-config` intentionally both mention provider/model, but
they are not the same resource.

`agentResource` answers: which executable actor is this, and what defaults
should it use at runtime?

Current Agent fields include:

```ts
{
  name: string
  description?: string
  avatarUrl?: string
  instructions?: string
  provider?: string
  model?: string
  temperature?: number
  tools?: string[]
  contextRound?: number
  ttsModel?: string
  videoModel?: string
}
```

Agent owns runtime preference and capability state. It should not own shared
API keys, endpoint catalogs, provider model lists, or credential rotation
policy.

`ai-config` answers: which AI services are available, which models belong to a
provider, and which credential should be used for a provider call?

The resources are:

```text
aiProviderResource   settings/providers/{providerId}.ttl
aiModelResource      settings/providers/{providerId}.ttl#{modelId}
credentialResource   settings/credentials.ttl#{credentialId}
```

These values are Pod base-relative resource ids. They intentionally do not
start with `/`: a slash-rooted relation such as
`/settings/providers/openai.ttl` resolves to the origin root on nested Pods,
while `settings/providers/openai.ttl` resolves under the current Pod. New
writers should use `aiConfigProviderRef()` and `aiConfigModelRef()` for
provider/model URI relation fields; readers continue to normalize legacy
absolute and slash-rooted references.

The separation is:

```text
Agent.provider / Agent.model
  runtime default selection for one Agent

AI Provider
  endpoint/catalog/family metadata such as baseUrl, proxyUrl, defaultModel

AI Model
  provider-provided model metadata linked by isProvidedBy

Credential
  named secret and routing state linked to a provider
```

Credential selection uses the shared helper:

```ts
const selected = selectAIConfigCredential('openai', credentialRows, providerRows)
```

Embedding defaults:

- `dashscope` is the canonical provider id for Qwen/DashScope embedding; `qwen`, `alibaba`, and `dashscope-cn` normalize to `dashscope`.
- The catalog default embedding model is `text-embedding-v4`, represented as an `EmbeddingModel`; callers can use it as a fallback when the user has a DashScope credential but no explicit `AIConfig.embeddingModel`. Legacy adapter DTOs may still expose `modelType: "embedding"`, but persisted RDF uses the subclass URI.
- `paddleocr` has the official PaddleOCR AI Studio endpoint as provider `baseUrl`; users should only provide the TOKEN/API key credential.

Selection semantics:

- Only active `service = "ai"` credentials with an API key are candidates.
- New credential ids are opaque random keys such as `cred_8f3k2x`; human meaning belongs in `label` and `isDefault`, not the URI fragment.
- A credential marked `isDefault` is preferred.
- If multiple defaults exist, the oldest `lastUsedAt` wins.
- If no default exists, credentials rotate by oldest `lastUsedAt`.
- `failCount` and stable id are tie breakers.
- Callers should update `lastUsedAt` after using the selected credential.

This means `ai-config` is a shared service/credential pool. Agent records only
refer to a provider/model default and runtime parameters.

## Contact / Person / Agent

Contact, Person, and Agent are distinct:

```text
Contact = address-book/social projection shown in Contacts and Chat
Person  = natural human identity
Agent   = executable runtime/capability root with an Agent home
```

AI Secretary has both:

```text
Contact
  contactType: agent
  about: Agent context-root URI

Agent
  root: /agents/__secretary__/
  meta: /agents/__secretary__/.meta
```

External people, services, or bots may appear as Contacts without being LinX
Agents. If something is modeled as an executable LinX Agent, the Agent resource
identity is the context-root container itself.

## Resource Ownership

Use Resource-first names in shared code:

```text
contactResource
chatResource
threadResource
messageResource
agentResource
aiProviderResource
aiModelResource
credentialResource
sessionResource
approvalResource
grantResource
auditResource
inboxNotificationResource
```

`*Table` exports are compatibility aliases for existing drizzle-solid call
sites. New shared model code should prefer `*Resource`.

## Pod Storage Patterns

Representative paths:

```text
/.data/contacts/{contactId}.ttl
/.data/chat/{chatId}/index.ttl#this
/.data/chat/{chatId}/index.ttl#{threadId}
/.data/task/{taskId}/index.ttl#{threadId}
/.data/chat/{chatId}/{yyyy}/{MM}/{dd}/messages.ttl#{messageId}
/agents/{agentId}/
/.data/sessions/{yyyy}/{MM}/{dd}/{sessionId}.ttl
settings/providers/{providerId}.ttl
settings/providers/{providerId}.ttl#{modelId}
settings/credentials.ttl#{credentialId}
```

Schema fields that are RDF relations should store resource URIs, not hidden
`xxxId` foreign keys. Short ids are acceptable at repository/helper boundaries
when the helper derives the canonical URI internally. If a fact must be
queried, synced, approved, audited, or used to reconstruct shared state, model
it as an explicit field or URI relation instead of hiding it in `metadata`.
`metadata` is only for opaque protocol ids, local cache keys, UI state,
compatibility data, and non-structural context. Prefer semantic relation names
such as `parent`, `chat`, `thread`, `message`, `task`, `delivery`, `session`,
`workspace`, `source`, and `trigger`. Thread ownership is `parent` with
`sioc:has_parent`.

External/API ids use a fixed promotion rule:

- `id` remains the Pod resource id, never an external system id.
- Opaque adapter ids stay under `metadata.protocols.<apiNs>` by default, for
  example `metadata.protocols.matrix.roomId/eventId/txnId` or
  `metadata.protocols.chatkit.chat_id/thread_id`.
- Promote an opaque id to a schema field only when it is required for
  cross-client query, dedupe, audit, recovery, or a stable shared protocol
  contract. The field description must say it is an external/runtime identifier,
  not an RDF link.
- Existing promoted examples are `Run.externalRunId`, `Message.toolCallId`,
  `Message.coordinationId`, and `Contact.externalPlatform/externalId`.

## Chat project editing and share revocation

From `0.2.54`, use `reconcileChatProjectContext(db, { previous, next })` when
saving an editor draft. Keep `previous` as the snapshot read before editing
and pass a separate `next` snapshot with the same workspace:

```ts
import { readChatProjectContext, reconcileChatProjectContext, markConversationShareRevoked } from '@undefineds.co/models'

const previous = await readChatProjectContext(db, workspaceUri)
const next = { ...previous, instructions: 'Keep answers concise.' }
const saved = await reconcileChatProjectContext(db, { previous, next })

// After the application has successfully revoked public access:
await markConversationShareRevoked(db, share.id)
```

Reconciliation writes changed settings and new or edited memories, removes
only memories deleted from the editor's baseline, then returns a fresh
snapshot. It leaves unchanged memories and memories added by another client
untouched. The writes are not an atomic transaction or a conflict-resolution
protocol; concurrent edits to the same memory still require coordination.
`writeChatProjectContext` remains available for full-snapshot replacement.

`markConversationShareRevoked(db, id, revokedAt?)` stores the revocation date
(current time by default) without deleting share metadata. It does not revoke
public access itself; that network operation belongs to the application.
`removeConversationShare` still deletes metadata instead.

## Design Rules

- Prefer standard RDF vocabularies such as VCARD, FOAF, SIOC, DCTerms,
  Schema.org, LDP, and Solid Chat vocabularies.
- Use `UDFS` only when a standard predicate does not describe the product
  concept.
- Keep UI-only state outside the Pod.
- Put durable shared state in Pod resources owned by this package.
- Add missing query/mutation helpers here before copying storage logic into
  CLI, web, desktop, or plugins.
- Do not store API secrets on Agent, Chat, Thread, Session, or Workspace.
- Do not duplicate repository/Git metadata on Session; keep it on Workspace
  metadata and snapshot it when audit requires reproducibility.

## Development Checklist

When adding or changing a durable model:

1. Add or update the schema/resource in `src/`.
2. Add namespace terms in `src/namespaces.ts` when needed.
3. Export the resource, row, insert, update, and repository/helper from
   `src/index.ts`.
4. Add tests for RDF predicates, subject templates, and cross-app helper
   semantics.
5. Update this README or the focused document under `docs/`.

## References

- [Solid Protocol](https://solidproject.org/TR/protocol)
- [Linked Data Platform](https://www.w3.org/TR/ldp/)
- [WebID Profile](https://www.w3.org/2005/Incubator/webid/spec/)
- [VCARD RDF](https://www.w3.org/TR/vcard-rdf/)
- [FOAF Vocabulary](http://xmlns.com/foaf/spec/)
- [SIOC Ontology](http://rdfs.org/sioc/spec/)
- [Dublin Core Terms](https://www.dublincore.org/specifications/dublin-core/dcmi-terms/)
- [Schema.org](https://schema.org/)

### Pure file/reader Note contracts

Import Note constants and input types from `@undefineds.co/models/file-reader-notes`. This subpath uses the canonical module without loading the root schema barrel. URI vocabulary remains available through `@undefineds.co/models/namespaces`; no schema or vocabulary values are duplicated.

The companion `@undefineds.co/models/file-reader-notes.schema` entry provides
`fileMetadataNoteResource`, `readerCoverageNoteResource`, their shared-factory
repository descriptors, and `fileMetadataNoteValues` / `readerCoverageNoteValues`.
For CRUD, map the caller's full HTTP(S) subject to exact ORM id and keep `about`
as a URI property. Both shapes share `UDFS.Note` and `/.data/`; `noteKind` is a
property, never a filename category. Use `findByIri` / `updateByIri` / `deleteByIri`
and compare returned `@id` (the ORM row's `id` is base-relative). See
[the binding contract](docs/file-reader-notes.md) for collection discrimination
and addressability constraints. Content-only serializers and real Pod CRUD
remain separate capabilities.
