import { eq } from '@undefineds.co/drizzle-solid'
import type { SolidDatabase } from './repository'
import { sessionResource, type SessionRow } from './session'

/** Native runtime metadata only. Local paths, transcript text and secrets are excluded. */
export interface SessionInventoryItem {
  device: string
  harness: 'codex' | 'pi' | 'claude'
  sessionId: string
  updatedAt: number
  archived: boolean
  workspace?: string
  subagent?: boolean
}

const inventoryVersion = 1
const pageSize = 100

function normalize(item: SessionInventoryItem): SessionInventoryItem {
  for (const value of [item.device, item.sessionId]) {
    if (typeof value !== 'string' || !value.trim() || value.length > 512 || /[\u0000-\u001f]/.test(value)) {
      throw new Error('Invalid native session identifier')
    }
  }
  if (!['codex', 'pi', 'claude'].includes(item.harness) || typeof item.archived !== 'boolean'
    || !Number.isSafeInteger(item.updatedAt) || item.updatedAt < 0 || item.updatedAt > 8640000000000000) {
    throw new Error('Invalid native session metadata')
  }
  if (item.workspace !== undefined && (typeof item.workspace !== 'string' || !item.workspace
    || item.workspace.length > 255 || /[\\/\u0000-\u001f]/.test(item.workspace) || ['.', '..'].includes(item.workspace))) {
    throw new Error('Workspace must be a local directory name')
  }
  if (item.subagent !== undefined && typeof item.subagent !== 'boolean') throw new Error('Invalid subagent metadata')
  return {
    device: item.device, harness: item.harness, sessionId: item.sessionId,
    updatedAt: item.updatedAt, archived: item.archived,
    ...(item.workspace === undefined ? {} : { workspace: item.workspace }),
    ...(item.subagent === undefined ? {} : { subagent: item.subagent }),
  }
}

function ownerIdentity(owner: string): string {
  const url = new URL(owner)
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid session owner')
  return owner
}

/** Explicit base-relative id stays stable when a native file moves or its timestamp changes. */
export async function sessionInventoryResourceId(owner: string, input: SessionInventoryItem): Promise<string> {
  const item = normalize(input)
  const identity = JSON.stringify([ownerIdentity(owner), item.device, item.harness, item.sessionId])
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity))
  const key = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('')
  return `inventory/${key}.ttl`
}

function fromRow(owner: string, row: SessionRow): SessionInventoryItem | null {
  if (row.owner !== owner || !row.id?.startsWith('inventory/')) return null
  if (row.nativeInventoryVersion !== inventoryVersion) return null
  try {
    const item = normalize({
      device: row.nativeDevice, harness: row.tool, sessionId: row.nativeSessionId,
      updatedAt: new Date(row.updatedAt).getTime(), archived: row.status === 'archived',
      workspace: row.nativeWorkspaceName ?? undefined, subagent: row.nativeSubagent ?? undefined,
    } as SessionInventoryItem)
    if (row.status !== (item.archived ? 'archived' : 'paused')) return null
    return item
  } catch { return null }
}

function equal(left: SessionInventoryItem, right: SessionInventoryItem): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

/** Stable id ordering prevents source timestamp updates from shifting pagination. */
async function inventoryRows<TSchema extends Record<string, unknown>>(db: SolidDatabase<TSchema>, owner: string): Promise<SessionRow[]> {
  ownerIdentity(owner)
  const result: SessionRow[] = []
  const seen = new Set<string>()
  for (let offset = 0; ; offset += pageSize) {
    const rows = await db.select().from(sessionResource).where(eq(sessionResource.owner, owner))
      .orderBy(sessionResource.id, 'asc').limit(pageSize).offset(offset).execute()
    for (const row of rows) {
      if (!row.id || seen.has(row.id)) throw new Error('Session inventory pagination did not advance')
      seen.add(row.id)
      result.push(row)
    }
    if (rows.length < pageSize) break
  }
  return result
}

export async function listSessionInventory<TSchema extends Record<string, unknown>>(db: SolidDatabase<TSchema>, owner: string): Promise<SessionInventoryItem[]> {
  const result: SessionInventoryItem[] = []
  for (const row of await inventoryRows(db, owner)) {
    const item = fromRow(owner, row)
    if (item && row.id === await sessionInventoryResourceId(owner, item)) result.push(item)
  }
  return result
}

/** Each device publishes its own native metadata. Missing files never delete stored sessions. */
export async function syncSessionInventory<TSchema extends Record<string, unknown>>(db: SolidDatabase<TSchema>, owner: string, inputs: SessionInventoryItem[]): Promise<{ written: number; unchanged: number }> {
  ownerIdentity(owner)
  const items = inputs.map(normalize)
  const ids = await Promise.all(items.map(item => sessionInventoryResourceId(owner, item)))
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate native sessions in inventory batch')
  if (items.length === 0) return { written: 0, unchanged: 0 }
  const storedRows = new Map((await inventoryRows(db, owner)).map(row => [row.id, row]))
  let written = 0
  let unchanged = 0
  for (const [index, item] of items.entries()) {
    const id = ids[index]
    const listed = storedRows.get(id)
    const listedItem = listed && fromRow(owner, listed)
    if (listedItem && await sessionInventoryResourceId(owner, listedItem) === id
      && !listed.chat && !listed.thread && !listed.messages?.length
      && (listedItem.updatedAt > item.updatedAt || equal(listedItem, item))) { unchanged++; continue }
    const existing = await db.findById<SessionRow>(sessionResource, id)
    if (existing) {
      const prior = fromRow(owner, existing)
      if (!prior || await sessionInventoryResourceId(owner, prior) !== id
        || existing.chat || existing.thread || existing.messages?.length) {
        throw new Error('Session inventory identity conflicts with an existing session')
      }
      if (prior.updatedAt > item.updatedAt || equal(prior, item)) { unchanged++; continue }
    }
    const fields = {
      owner, tool: item.harness, status: item.archived ? 'archived' : 'paused',
      nativeInventoryVersion: inventoryVersion, nativeDevice: item.device, nativeSessionId: item.sessionId,
      ...(item.workspace === undefined ? {} : { nativeWorkspaceName: item.workspace }),
      ...(item.subagent === undefined ? {} : { nativeSubagent: item.subagent }),
      updatedAt: new Date(item.updatedAt),
    }
    if (existing) await db.updateById(sessionResource, id, { ...fields, archivedAt: item.archived ? new Date(item.updatedAt) : null, nativeWorkspaceName: item.workspace ?? null, nativeSubagent: item.subagent ?? null })
    else await db.insert(sessionResource).values({ id, ...fields, createdAt: new Date(), ...(item.archived ? { archivedAt: new Date(item.updatedAt) } : {}) }).execute()
    const stored = await db.findById<SessionRow>(sessionResource, id)
    const confirmed = stored && fromRow(owner, stored)
    if (!confirmed || stored?.id !== id || !equal(confirmed, item)) throw new Error('Session inventory write was not confirmed')
    written++
  }
  return { written, unchanged }
}
