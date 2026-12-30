import { describe, expect, it } from 'vitest'
import { listSessionInventory, sessionInventoryResourceId, syncSessionInventory } from '../src/session-inventory'
import type { SessionInventoryItem } from '../src/session-inventory'
import { sessionResource } from '../src/session'
import type { SolidDatabase } from '../src/repository'

const owner = 'https://example.test/alice/profile/card#me'
const item: SessionInventoryItem = { device: 'mini', harness: 'codex', sessionId: 'native-1', updatedAt: 1700000000000, archived: false, workspace: 'xpod' }
function database() {
  const rows = new Map<string, any>()
  const writes: any[] = []
  const pages: number[] = []
  const reads: string[] = []
  let offset = 0
  let limit = 0
  let omitWrite = false
  const db = {
    findById: async (resource: unknown, id: string) => { expect(resource).toBe(sessionResource); reads.push(id); return rows.get(id) ?? null },
    updateById: async (_resource: unknown, id: string, patch: any) => { writes.push(patch); if (!omitWrite) rows.set(id, { ...rows.get(id), ...patch }) },
    insert: () => ({ values: (row: any) => ({ execute: async () => { writes.push(row); if (!omitWrite) rows.set(row.id, structuredClone(row)); return [] } }) }),
    select: () => ({ from: (resource: unknown) => { expect(resource).toBe(sessionResource); return query } }),
  }
  const query = {
    where: () => query,
    orderBy: (field: unknown, direction: string) => { expect(field).toBe(sessionResource.id); expect(direction).toBe('asc'); return query },
    limit: (n: number) => { limit = n; return query },
    offset: (n: number) => { offset = n; pages.push(n); return query },
    execute: async () => [...rows.values()].sort((a, b) => a.id.localeCompare(b.id)).slice(offset, offset + limit),
  }
  return { db: db as unknown as SolidDatabase, rows, writes, pages, reads, discardWrites: () => { omitWrite = true } }
}

describe('native session inventory', () => {
  it('uses separate identities for devices, harnesses and owners independent of update time', async () => {
    const id = await sessionInventoryResourceId(owner, item)
    expect(id).toMatch(/^inventory\/[a-f0-9]{64}\.ttl$/)
    expect(await sessionInventoryResourceId(owner, { ...item, updatedAt: item.updatedAt + 1, archived: true })).toBe(id)
    expect(await sessionInventoryResourceId(owner, { ...item, device: 'macbook' })).not.toBe(id)
    expect(await sessionInventoryResourceId(owner, { ...item, harness: 'pi' })).not.toBe(id)
    expect(await sessionInventoryResourceId('https://example.test/bob/#me', item)).not.toBe(id)
    expect(sessionResource.resolveUri(id)).toBe(`/.data/sessions/${id}`)
    expect(sessionResource.buildId({ id, createdAt: new Date() })).toBe(id)
  })

  it('stores metadata, confirms it, skips unchanged scans and preserves newer results', async () => {
    const fixture = database()
    const extra = { ...item, content: 'never upload', token: 'never upload', path: '/private/home' }
    expect(await syncSessionInventory(fixture.db, owner, [extra])).toEqual({ written: 1, unchanged: 0 })
    expect(JSON.stringify(fixture.writes)).not.toContain('never upload')
    expect(JSON.stringify(fixture.writes)).not.toContain('/private/home')
    expect(await listSessionInventory(fixture.db, owner)).toEqual([item])
    fixture.reads.length = 0
    expect(await syncSessionInventory(fixture.db, owner, [item])).toEqual({ written: 0, unchanged: 1 })
    expect(fixture.reads).toHaveLength(0)
    expect(await syncSessionInventory(fixture.db, owner, [{ ...item, updatedAt: item.updatedAt - 1 }])).toEqual({ written: 0, unchanged: 1 })
    const archived = { ...item, updatedAt: item.updatedAt + 1, archived: true }
    expect(await syncSessionInventory(fixture.db, owner, [archived])).toEqual({ written: 1, unchanged: 0 })
    expect(fixture.rows.size).toBe(1)
    expect(await listSessionInventory(fixture.db, owner)).toEqual([archived])
    expect(await syncSessionInventory(fixture.db, owner, [])).toEqual({ written: 0, unchanged: 0 })
    expect(fixture.rows.size).toBe(1)
  })

  it('rejects unrelated records at the destination before a write', async () => {
    const fixture = database()
    const id = await sessionInventoryResourceId(owner, item)
    fixture.rows.set(id, { id, owner, tool: 'codex', status: 'active' })
    await expect(syncSessionInventory(fixture.db, owner, [item])).rejects.toThrow('conflicts')
    expect(fixture.writes).toHaveLength(0)
  })

  it('rejects silent failed writes and propagates reads', async () => {
    const fixture = database()
    fixture.discardWrites()
    await expect(syncSessionInventory(fixture.db, owner, [item])).rejects.toThrow('not confirmed')
    fixture.db.findById = async () => { throw new Error('connection failed') }
    await expect(syncSessionInventory(fixture.db, owner, [item])).rejects.toThrow('connection failed')
  })

  it('reads all stable pages, filtering other owners and ordinary sessions', async () => {
    const fixture = database()
    const items = Array.from({ length: 205 }, (_, i) => ({ ...item, sessionId: `native-${i}` }))
    await syncSessionInventory(fixture.db, owner, items)
    fixture.rows.set('other-session.ttl', { id: 'other-session.ttl', owner, tool: 'codex' })
    const other = 'https://example.test/bob/#me'
    await syncSessionInventory(fixture.db, other, [item])
    fixture.pages.length = 0
    expect(await listSessionInventory(fixture.db, owner)).toHaveLength(205)
    expect(fixture.pages).toEqual([0, 100, 200])
  })

  it('preserves subagent metadata and opaque child session ids', async () => {
    const fixture = database()
    const child = { ...item, harness: 'claude' as const, sessionId: 'parent-uuid:agent-deadbeef', subagent: true }
    await syncSessionInventory(fixture.db, owner, [child])
    expect(await listSessionInventory(fixture.db, owner)).toEqual([child])
  })

  it('fails rather than truncating a server that repeats a pagination page', async () => {
    const fixture = database()
    const rows = Array.from({ length: 100 }, (_, i) => ({ id: `row-${i}`, owner }))
    const query = { where: () => query, orderBy: () => query, limit: () => query, offset: () => query, execute: async () => rows }
    fixture.db.select = (() => ({ from: () => query })) as typeof fixture.db.select
    await expect(listSessionInventory(fixture.db, owner)).rejects.toThrow('did not advance')
  })

  it('validates an entire batch before writing and rejects ambiguous duplicates', async () => {
    const fixture = database()
    await expect(syncSessionInventory(fixture.db, owner, [item, { ...item, workspace: '/Users/me/project' }])).rejects.toThrow('directory name')
    await expect(syncSessionInventory(fixture.db, owner, [item, item])).rejects.toThrow('Duplicate')
    await expect(syncSessionInventory(fixture.db, owner, [{ ...item, updatedAt: NaN }])).rejects.toThrow('metadata')
    expect(fixture.writes).toHaveLength(0)
  })
})
