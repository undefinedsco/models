import { describe, expect, it } from 'vitest'
import {
  acknowledgeSpecification,
  isSpecificationAcknowledged,
  observeSpecification,
  readRunSpecification,
  sameSpecificationVersion,
  type RunSpecification,
  type SpecificationVersion,
} from '../src/specification-revision'

const specification = 'https://pod.example/specifications/task.md'
const versionA: SpecificationVersion = { specification, specEtag: '"A"', specRevision: 1 }
const documentB = { specification, specEtag: '"B"' }
const acknowledgedA: RunSpecification = {
  ...versionA,
  acknowledgedSpecEtag: '"A"',
  acknowledgedSpecRevision: 1,
}

describe('readRunSpecification', () => {
  it.each([
    {},
    { id: 'ordinary-run', status: 'running' },
    { specification: null, specEtag: null, specRevision: null, acknowledgedSpecEtag: null, acknowledgedSpecRevision: null },
  ])('returns undefined when the row has no specification tracking facts (%j)', row => {
    expect(readRunSpecification(row)).toBeUndefined()
  })

  it('extracts only specification tracking fields from a persisted run', () => {
    const row = Object.freeze({ ...acknowledgedA, id: 'run-1', status: 'running' })
    expect(readRunSpecification(row)).toEqual(acknowledgedA)
  })

  it('reads a target with no acknowledgement', () => {
    expect(readRunSpecification(versionA)).toEqual(versionA)
  })

  it('reads a previous acknowledgement while a newer target awaits confirmation', () => {
    const pending = { ...acknowledgedA, specEtag: '"B"', specRevision: 2 }
    expect(readRunSpecification(pending)).toEqual(pending)
  })

  it.each([
    ['missing URI', { specification: undefined }],
    ['missing ETag', { specEtag: null }],
    ['missing revision', { specRevision: undefined }],
    ['non-string URI', { specification: 12 }],
    ['relative URI', { specification: 'specifications/task.md' }],
    ['non-HTTP URI', { specification: 'file:///tmp/task.md' }],
    ['non-string ETag', { specEtag: 12 }],
    ['empty ETag', { specEtag: '' }],
    ['unquoted ETag', { specEtag: 'A' }],
    ['weak ETag', { specEtag: 'W/"A"' }],
    ['string revision', { specRevision: '1' }],
    ['zero revision', { specRevision: 0 }],
    ['negative revision', { specRevision: -1 }],
    ['fractional revision', { specRevision: 1.5 }],
    ['unsafe revision', { specRevision: Number.MAX_SAFE_INTEGER + 1 }],
    ['non-finite revision', { specRevision: Infinity }],
    ['NaN revision', { specRevision: NaN }],
    ['acknowledgement ETag without revision', { acknowledgedSpecEtag: '"A"' }],
    ['acknowledgement revision without ETag', { acknowledgedSpecRevision: 1 }],
    ['weak acknowledgement ETag', { acknowledgedSpecEtag: 'W/"A"', acknowledgedSpecRevision: 1 }],
    ['non-integer acknowledgement revision', { acknowledgedSpecEtag: '"A"', acknowledgedSpecRevision: 0.5 }],
    ['different ETag at the same revision', { acknowledgedSpecEtag: '"B"', acknowledgedSpecRevision: 1 }],
    ['acknowledgement ahead of target', { acknowledgedSpecEtag: '"A"', acknowledgedSpecRevision: 2 }],
  ])('rejects %s', (_name, overrides) => {
    expect(() => readRunSpecification({ ...versionA, ...overrides })).toThrow()
  })

  it.each([
    ['missing authority', 'https:///specifications/task.md'],
    ['malformed URL', 'https://[invalid]/task.md'],
    ['invalid port', 'https://pod.example:99999/task.md'],
    ['userinfo', 'https://user:password@pod.example/task.md'],
    ['empty userinfo', 'https://@pod.example/task.md'],
    ['query', 'https://pod.example/task.md?version=1'],
    ['fragment', 'https://pod.example/task.md#section'],
    ['space', 'https://pod.example/task name.md'],
    ['tab', 'https://pod.example/task\t.md'],
    ['control character', 'https://pod.example/task\u0000.md'],
    ['C1 control character', 'https://pod.example/task\u0080.md'],
    ['backslash', 'https://pod.example/task\\name.md'],
  ])('rejects a specification URI with %s when reading or observing', (_name, specification) => {
    expect(() => readRunSpecification({ ...versionA, specification })).toThrow()
    expect(() => observeSpecification(undefined, { specification, specEtag: '"A"' })).toThrow()
  })

  it('rejects acknowledgement facts without a target', () => {
    expect(() => readRunSpecification({ acknowledgedSpecEtag: '"A"', acknowledgedSpecRevision: 1 })).toThrow()
  })
})

describe('observeSpecification', () => {
  it('starts the first observed version at revision one without acknowledgement', () => {
    expect(observeSpecification(undefined, { specification, specEtag: '"A"' })).toEqual(versionA)
  })

  it('keeps the revision and acknowledgement when the document is unchanged', () => {
    expect(observeSpecification(acknowledgedA, versionA)).toEqual(acknowledgedA)
  })

  it('increments the target revision and preserves the previous acknowledgement on change', () => {
    expect(observeSpecification(acknowledgedA, documentB)).toEqual({
      ...acknowledgedA,
      specEtag: '"B"',
      specRevision: 2,
    })
  })

  it('rejects switching to a different specification file', () => {
    expect(() => observeSpecification(acknowledgedA, {
      specification: 'https://pod.example/specifications/other.md',
      specEtag: '"A"',
    })).toThrow()
  })

  it('requires a new acknowledgement after observing A then B then A', () => {
    const versionB = observeSpecification(acknowledgedA, documentB)
    const returnedA = observeSpecification(versionB, versionA)
    expect(returnedA).toEqual({ ...acknowledgedA, specRevision: 3 })
    expect(isSpecificationAcknowledged(returnedA)).toBe(false)
  })

  it('continues the revision sequence after a persisted run is reloaded', () => {
    const persisted = JSON.parse(JSON.stringify({ ...acknowledgedA, specEtag: '"B"', specRevision: 2 }))
    expect(observeSpecification(readRunSpecification(persisted), versionA)).toEqual({ ...acknowledgedA, specRevision: 3 })
  })

  it('rejects revision overflow while preserving the previous state', () => {
    const previous = Object.freeze({ ...acknowledgedA, specRevision: Number.MAX_SAFE_INTEGER })
    expect(() => observeSpecification(previous, documentB)).toThrow('Specification revision overflow')
    expect(previous).toEqual({ ...acknowledgedA, specRevision: Number.MAX_SAFE_INTEGER })
  })

  it('keeps an unchanged document valid at the maximum safe revision', () => {
    const previous = { ...acknowledgedA, specRevision: Number.MAX_SAFE_INTEGER }
    expect(observeSpecification(previous, versionA)).toEqual(previous)
  })

  it('does not mutate the prior state or observed document', () => {
    const previous = Object.freeze({ ...acknowledgedA })
    const document = Object.freeze({ ...documentB })
    observeSpecification(previous, document)
    expect(previous).toEqual(acknowledgedA)
    expect(document).toEqual(documentB)
  })
})

describe('acknowledgeSpecification', () => {
  it('acknowledges the exact current target', () => {
    expect(acknowledgeSpecification(versionA, versionA)).toEqual(acknowledgedA)
  })

  it('is idempotent for repeated acknowledgement of the current target', () => {
    expect(acknowledgeSpecification(acknowledgedA, versionA)).toEqual(acknowledgedA)
  })

  it.each([
    ['old revision with a reused ETag', { ...versionA }],
    ['different ETag', { ...versionA, specEtag: '"B"', specRevision: 3 }],
    ['different document', { ...versionA, specification: 'https://pod.example/specifications/other.md', specRevision: 3 }],
  ])('rejects acknowledgement for %s', (_name, expected) => {
    expect(() => acknowledgeSpecification({ ...acknowledgedA, specRevision: 3 }, expected)).toThrow()
  })

  it('replaces the previous acknowledgement when the new target is confirmed', () => {
    const target = { ...versionA, specEtag: '"B"', specRevision: 2 }
    expect(acknowledgeSpecification({ ...acknowledgedA, ...target }, target)).toEqual({
      ...target,
      acknowledgedSpecEtag: '"B"',
      acknowledgedSpecRevision: 2,
    })
  })

  it('does not mutate the current state or expected version', () => {
    const current = Object.freeze({ ...versionA })
    const expected = Object.freeze({ ...versionA })
    acknowledgeSpecification(current, expected)
    expect(current).toEqual(versionA)
    expect(expected).toEqual(versionA)
  })
})

describe('isSpecificationAcknowledged', () => {
  it('returns false when no acknowledgement exists', () => {
    expect(isSpecificationAcknowledged(versionA)).toBe(false)
  })

  it('returns true for an acknowledgement of the current target', () => {
    expect(isSpecificationAcknowledged(acknowledgedA)).toBe(true)
  })

  it('returns false while the target is newer than the acknowledgement', () => {
    expect(isSpecificationAcknowledged({ ...acknowledgedA, specEtag: '"B"', specRevision: 2 })).toBe(false)
  })
})

describe('sameSpecificationVersion', () => {
  it('matches identical document, ETag and revision values', () => {
    expect(sameSpecificationVersion(versionA, { ...versionA })).toBe(true)
  })

  it.each([
    ['document URI', { specification: 'https://pod.example/specifications/other.md' }],
    ['ETag', { specEtag: '"B"' }],
    ['revision after A to B to A', { specRevision: 3 }],
  ])('rejects old evidence with a different %s', (_name, overrides) => {
    expect(sameSpecificationVersion(versionA, { ...versionA, ...overrides })).toBe(false)
  })
})
