import { describe, expect, it } from 'vitest'
import {
  DCTerms,
  UDFS,
  officialPodModelDescriptors,
  podSchema,
  solidResources,
  superAgentBindingDescriptor,
  superAgentBindingRepository,
  superAgentBindingResource,
  superAgentBindingResourceId,
  SuperAgentAlignmentStatus,
  SuperAgentBindingRole,
  SuperAgentBindingStatus,
} from '../src'

describe('superAgentBindingResource schema', () => {
  it('uses layout-only deterministic browser-safe resource IDs', () => {
    const id1 = superAgentBindingResourceId('hs_3656825565ec2f51bb33')
    const id2 = superAgentBindingResourceId('hs_3656825565ec2f51bb33')
    const idOther = superAgentBindingResourceId('hs_72a05f25a64ea6414e5c')

    expect(id1).toBe(id2)
    expect(id1).toMatch(/^sa_[a-f0-9]{32}\.ttl$/)
    expect(id1).not.toBe(idOther)
    expect(id1).not.toContain('codex')
    expect(id1).not.toContain('antigravity')
    expect(id1).not.toContain('superagent')
    expect(() => superAgentBindingResourceId('   ')).toThrow()
  })

  it('registers resource, repository, and official Pod descriptor', () => {
    expect(solidResources.superAgentBindingResource).toBe(superAgentBindingResource)
    expect(superAgentBindingRepository.namespace).toBe('superagent-binding')
    expect(officialPodModelDescriptors).toContain(superAgentBindingDescriptor)

    const described = podSchema.describe(UDFS.SuperAgentBinding)
    expect(described?.resourceKind).toBe('superagent-binding')
    expect(described?.storage.base).toBe('/.data/superagents/')
    expect(described?.fields.sessionKey.predicate).toBe(UDFS.sourceKey)
    expect(described?.fields.harnessId.predicate).toBe(UDFS.backend)
    expect(described?.fields.deviceId.predicate).toBe(UDFS.appliedOn)
    expect(described?.fields.nativeSessionId.predicate).toBe(UDFS.externalId)
    expect(described?.fields.title.predicate).toBe(DCTerms.title)
    expect(described?.fields.authorityRoot.predicate).toBe(UDFS.root)
    expect(described?.fields.alignmentStatus.predicate).toBe(UDFS.syncStatus)
    expect(described?.writableFields).not.toContain('id')
  })

  it('exposes canonical status and role constants', () => {
    expect(SuperAgentBindingRole.SUPERAGENT).toBe('superagent')
    expect(SuperAgentBindingStatus.PROMOTED).toBe('promoted')
    expect(SuperAgentBindingStatus.DEMOTED).toBe('demoted')
    expect(SuperAgentAlignmentStatus.PENDING).toBe('pending')
    expect(SuperAgentAlignmentStatus.ALIGNED).toBe('aligned')
    expect(SuperAgentAlignmentStatus.QUEUED).toBe('queued')
    expect(SuperAgentAlignmentStatus.FAILED).toBe('failed')
  })
})
