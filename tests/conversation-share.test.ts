import { describe, expect, it, vi } from 'vitest'
import type { SolidDatabase } from '../src/repository'
import {
  conversationShareRepository,
  conversationShareResource,
  markConversationShareRevoked,
  removeConversationShare,
} from '../src'

// Regression: published models lacked the APIs consumed by LinX Chat.
describe('conversation shares', () => {
  it('have their own repository', () => {
    expect(conversationShareRepository.namespace).toBe('conversation-share')
  })

  it('supplies the current revocation timestamp when omitted', async () => {
    const updateById = vi.fn()
    const before = Date.now()
    const result = await markConversationShareRevoked({ updateById } as unknown as SolidDatabase, 'share.ttl')
    expect(result.revokedAt.getTime()).toBeGreaterThanOrEqual(before)
    expect(result.revokedAt.getTime()).toBeLessThanOrEqual(Date.now())
    expect(updateById).toHaveBeenCalledWith(conversationShareResource, 'share.ttl', { revokedAt: result.revokedAt })
  })

  it('rejects failed revocation persistence rather than reporting success', async () => {
    const updateById = vi.fn().mockRejectedValue(new Error('Forbidden'))
    await expect(markConversationShareRevoked({ updateById } as unknown as SolidDatabase, 'share.ttl')).rejects.toThrow('Forbidden')
  })

  it('marks revocation by exact id without deleting metadata', async () => {
    const updateById = vi.fn()
    const deleteById = vi.fn()
    const revokedAt = new Date('2026-09-07T00:00:00Z')
    await expect(markConversationShareRevoked({ updateById, deleteById } as unknown as SolidDatabase,
      'share-1.ttl', revokedAt)).resolves.toEqual({ id: 'share-1.ttl', revokedAt })
    expect(updateById).toHaveBeenCalledWith(conversationShareResource, 'share-1.ttl', { revokedAt })
    expect(deleteById).not.toHaveBeenCalled()
  })

  it('removes share metadata through an exact base-relative id operation', async () => {
    const deleteById = vi.fn(async () => true)
    const exactDb = { deleteById } as unknown as SolidDatabase

    await expect(removeConversationShare(exactDb, 'share-1.ttl')).resolves.toEqual({ id: 'share-1.ttl' })
    expect(deleteById).toHaveBeenCalledWith(conversationShareResource, 'share-1.ttl')
  })
})
