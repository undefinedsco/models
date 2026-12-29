# Agent Runtime Model

This document defines the durable Pod semantics for LinX agent runtime state.
It is the shared models-level contract for app, CLI, desktop, sidecar, and
future workers. UI shells must not redefine these relationships locally.

## Core Principle

LinX uses an Agent-centered runtime model.

```text
Agent owns capability.
Thread owns the concrete timeline under one parent command surface via `sioc:has_parent`.
Repository owns source-control metadata.
Workspace owns the concrete working code area.
Run binds concrete Agent Runtime execution to Thread + Workspace; Session is a lightweight lifecycle projection for a Thread.
```

The important correction is that rules, skills, MCP, backend, and compaction
belong to the Agent, not to a filesystem folder. A workspace/worktree can
contribute rule sources such as `AGENTS.md`, but the Agent's loader decides how
to read, merge, and snapshot them.

Runtime sessions still distinguish workspaces. The same Agent home can run in
different repositories, workspaces/worktrees, branches, or cwd values across
sessions. The workspace/worktree is an execution binding, not the owner of Agent
capability.

## Resource Ownership

### Agent

An Agent is a durable actor/capability root in the Pod. Every Agent must have an
Agent home container. LinX no longer supports executable Agents without an
Agent filesystem/home.

```text
/agents/{agentId}/
  .meta
  profile/card
  config/
  rules/
  skills/
  mcp/
  backends/
  compaction/
  memory/
  snapshots/
```

Agent home owns:

- rules loading policy
- enabled skills
- MCP profile
- backend profiles and defaults
- compaction policy
- durable memory/index state
- effective runtime snapshots

The Agent resource identity is the context-root container itself, for example
`/agents/__secretary__/`. A Solid `.meta` document may describe that container,
but `.meta` is not the Agent identity.

### Contact / Person / Agent

Contact, Person, and Agent must remain distinct.

Contact is the address-book/social projection: the object a user sees in
Contacts and Chat lists. It answers "who or what am I talking to". Contact is
the user's relationship/card about a person, agent, group, or external resource;
it is not necessarily that resource's canonical identity.

Person is a natural human identity. A Person may have a WebID/profile and may
be represented by one or more Contacts in different users' Pods.

Agent is the executable runtime/capability root: the object that owns rules,
skills, MCP, backend, compaction, memory, and snapshots. It answers "what can
execute work".

AI Secretary has both a Contact projection and an Agent identity:

```text
Contact
  type: AgentContact
  display name: AI Secretary
  links to Agent context-root URI

Agent
  root: /agents/__secretary__/
  meta: /agents/__secretary__/.meta
  owns runtime capability/config
```

Humans usually have Person identity plus Contact projection. They do not get
Agent home containers unless they are also executable LinX Agents.

External people, services, or bots can appear as Contact projections without
being LinX Agents. If something is modeled as an Agent in LinX, it must have an
Agent home container and owned runtime filesystem state.

Recommended rule:

```text
Contact is for relationship and UI discoverability.
Person is for human identity.
Agent is for execution capability and owned runtime state.
```

This allows the Contacts module to group people, AI agents, organizations, and
groups, while keeping Agent runtime configuration under Agent home.

### Thread

Thread is the concrete sub-timeline/place under one parent command surface
(Chat or Task). It answers "which run/timeline/place does this message belong
to". Persist the owner as `thread.parent` using `sioc:has_parent`.

Thread does not own rules, skills, MCP, backend, or compaction.

### Repository

Repository is a durable Pod resource representing source-control metadata. It
is not the working code area and does not need a product management page in the
first version. Use an internal Pod resource URI as the subject, not the GitHub
URL or local filesystem path.

Recommended shape:

```text
/.data/repositories/{repositoryId}.ttl
```

The repository resource may store:

- display name
- provider/origin metadata in its metadata fields
- remote URL(s) as literal metadata values
- default branch name as a literal
- content identity/fingerprint if available

Do not use a GitHub URL as the repository subject. A repository can be private,
local-only, cloned by SSH, moved between remotes, or have multiple remotes.
Store GitHub/GitLab/local origin details inside the Repository resource
metadata instead.

Repository is for identity and metadata, not navigation. Product surfaces should
normally open Workspace, not Repository.

Example Repository metadata:

```text
provider        "github"
owner           "undefinedsco"
name            "LinX"
primaryRemote   "git@github.com:undefinedsco/LinX.git"
webUrl          "https://github.com/undefinedsco/LinX"
defaultBranch   "main"
remotes         [{ name: "origin", url: "..." }]
```

### Workspace / Worktree

Workspace is the concrete working code area that a runtime can operate on. In
Git-backed coding flows, Workspace is usually a worktree/checkout. It is
separate from Repository because one repository can have many workspaces,
worktrees, branches, paths, and dirty states.

Recommended shape:

```text
/.data/workspaces/{workspaceId}/
  .meta
```

Workspace should be modeled as a container resource. The workspace WebID/URI is
the container URI itself. Its metadata belongs in `.meta`, which is the Solid
container metadata document.

The Workspace `.meta` should link to the Repository metadata resource and store:

- ~~local path/cwd as literal values~~ (no longer used; see WorkCopy below)
- current branch/ref as snapshot literal values
- current commit SHA as literal value
- dirty state
- runtime-safe workspace metadata

Workspace URI should be an internal Pod container URI. Local paths are
machine-local facts and are not stored in the Pod (see WorkCopy).

### Session

Session is a lightweight runtime/collaboration lifecycle projection for a
Thread. It should be light.

Session should reference:

- Owner WebID or Agent URI
- Related Chat URI when the lifecycle projection is chat-scoped
- Thread URI

Session should snapshot, not explode, Agent internals. Do not hang every rules,
skills, MCP, backend, or compaction file from Session as individual relations.
The Agent context root is the Agent resource URI. Do not derive identity from
the `.meta` storage document.

Recommended Session fields:

```text
owner                      owner WebID or Agent URI
chat                       optional related Chat URI
thread                     Thread URI
status                     runtime/collaboration lifecycle state
tool                       runtime tool/backend label
tokenUsage                 aggregate token usage when available
messages                   message URI list when a session needs a projection
policy                     optional policy URI
policyVersion              optional policy version
metadata                   opaque adapter/UI metadata
```

Concrete execution attempts, workspace binding, lease/heartbeat, and external
runtime ids belong to `Run`, not Session.

Session should not duplicate repository or Git metadata such as GitHub URL,
branch, commit SHA, cwd, owner, dirty state, or default branch. Those belong to
Workspace metadata. If a Session needs reproducible audit, record a
`workspaceSnapshot` URI/hash that points to the Workspace metadata snapshot used
at launch/completion.

## Worker Repository, Baseline, Account and Actions

Task may reference a Repository (`udfs:repository`), the baseline as requested
(`udfs:baseRef`, a branch name or commit SHA) and the account it asked for
(`udfs:accountLabel`, a user-chosen name, never a credential). All optional.
Session carries `udfs:accountLabel` for the account actually used; it does not
change when the session is resumed. The harness of a Session is `Session.tool`.

### WorkCopy

`WorkCopy` (`/.data/work-copies/{key}.ttl`) is one task's working copy of a
repository on one device. `Task.workspace` / `Run.workspace` are unchanged.

| Field | Predicate | Notes |
|---|---|---|
| `task`, `repository` | `udfs:task`, `udfs:repository` | required links |
| `device` | `udfs:executionDevice` | required, opaque device id |
| `runner` | `udfs:runner` | same format as `Run.runner`, e.g. `acp:claude` |
| `accountLabel` | `udfs:accountLabel` | account used |
| `status` | `udfs:status` | see below |
| `baseRef`, `baseCommit` | `udfs:baseRef`, `udfs:baseCommit` | requested baseline; SHA pinned at preparation |
| `failureCode` | `udfs:lastFailureCode` | short category only, never raw error text |
| `createdAt`, `updatedAt`, `reclaimedAt` | `dcterms:created`, `dcterms:modified`, `udfs:reclaimedAt` | |

Status values and allowed transitions (enforced by the runtime, not by models):

```text
preparing     -> ready | failed
ready         -> changes_saved | failed
changes_saved -> reclaimed
failed        -> reclaimed   (only if nothing needs saving)
```

- `reclaimed` is only reachable from `changes_saved`, or from `failed` when the
  copy never held changes. A `ready` copy whose changes are not saved must not
  be reclaimed; it stays `ready` (or becomes `failed` with a code) until the
  user acts. `reclaimed` is terminal and sets `reclaimedAt`.
- `changes_saved` means nothing in the copy is unsaved. A copy the runtime has
  verified to be unchanged, such as a read-only task's, enters it directly.
- `baseCommit` is written once, when leaving `preparing`.

No local path is stored anywhere in the Pod. Earlier text above that places the
local path/cwd in Workspace `.meta` is no longer used: no code in models or xpod
reads or writes it, and local paths stay device-local.

### Actions

`WorkerAction` defines the action IRIs for `grantResource.action` when a Worker
acts on a repository (`grantResource.target`): `read` = `odrl:read`,
`edit` = `odrl:modify`, `test` = `udfs:testAction`. Only vocabulary lives in
models; decisions belong to the runtime. Device limits, prepare commands and
source directories are device-local and not modelled.

## Branch / Ref Modeling

Branch should be recorded on Workspace metadata, but it should not be a
first-class URI by default.

Git branches are mutable refs inside a repository. They are usually better
stored as literals on Workspace snapshots:

```text
branchRef   "refs/heads/feat/login-experience-v2"
branchName  "feat/login-experience-v2"
startCommit "ac968f9..."
endCommit   "..."
```

Always record the commit SHA when recording a branch. The branch name is a
mutable convenience; the commit SHA is the reproducible source identity. This is
Workspace metadata, not Session metadata.

Detached HEAD case:

```text
branchRef   null
branchName  null
startCommit "..."
```

Upgrade branch/ref to a Pod URI only if the product needs to attach durable
state to the ref itself across sessions, for example branch-level review
history, ownership, policy, or release readiness.

If upgraded later, model it as a repository-owned resource, not as a global URL:

```text
/.data/repositories/{repositoryId}.ttl#ref-{encodedRefName}
```

or:

```text
/.data/repositories/{repositoryId}/refs/{encodedRefName}.ttl
```

Until that need exists, literals are simpler and more correct.

## Namespace Rule

Custom predicates and classes must use the company namespace:

```text
https://undefineds.co/ns#
```

Use `udfs:` terms in models-level RDF contracts.

Example predicates:

```text
udfs:agent
udfs:repository
udfs:workspace
udfs:branchRef
udfs:branchName
udfs:startCommit
udfs:endCommit
udfs:workspaceSnapshot
udfs:effectiveConfigHash
udfs:effectiveConfigSnapshot
```

Actual Pod resource subjects should be user-owned Pod URLs, for example:

```text
</agents/__secretary__/>
</.data/repositories/linx.ttl>
</.data/workspaces/linx-feature-login/>
</.data/sessions/2026/05/14/sess-123.ttl>
```

The namespace identifies predicate semantics. The Pod URL identifies the user's
resource instance. Do not confuse the two.

## Example

```ttl
<#sess-123>
  a udfs:Session ;
  udfs:agent </agents/__secretary__/> ;
  udfs:inThread </.data/chat/chat-1/index.ttl#thread-1> ;
  udfs:workspace </.data/workspaces/linx-feature-login/> ;
  udfs:workspaceSnapshot </.data/workspaces/linx-feature-login/snapshots/2026-05-13T120000Z.ttl> ;
  udfs:effectiveConfigHash "sha256:..." ;
  udfs:effectiveConfigSnapshot </agents/__secretary__/snapshots/2026-05-13T120000Z.ttl> .
```

This keeps Session light and replayable: it references the Agent and the
Workspace, and optionally records snapshot pointers for audit. Repository and
Git metadata are reached through the Workspace metadata instead of being
duplicated on every Session.
