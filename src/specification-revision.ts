/** A document version observed within one Run; revisions are not comparable across Runs. */
export interface SpecificationVersion {
  specification: string
  specEtag: string
  specRevision: number
}

export interface RunSpecification extends SpecificationVersion {
  acknowledgedSpecEtag?: string
  acknowledgedSpecRevision?: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function isSpecificationUri(value: unknown): value is string {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)
    || /[\s\u0000-\u001f\u007f-\u009f\\?#]/u.test(value)) return false

  // Check the original authority as well: URL parsing erases empty userinfo.
  const authority = value.slice(value.indexOf('://') + 3).split('/')[0]
  if (!authority || authority.includes('@')) return false
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && url.hostname !== '' && url.username === '' && url.password === ''
  } catch {
    return false
  }
}

function isStrongEtag(value: unknown): value is string {
  // Keep the quotes. Embedded quotes, whitespace, controls and ETag lists are invalid.
  return typeof value === 'string' && value.length >= 2 && value.startsWith('"') && value.endsWith('"')
    && !/[^\x21\x23-\x7e\xa0-\xff]/.test(value.slice(1, -1))
}

function isRevision(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

function isSpecificationVersion(value: unknown): value is SpecificationVersion {
  return isRecord(value) && isSpecificationUri(value.specification)
    && isStrongEtag(value.specEtag) && isRevision(value.specRevision)
}

/** Read only explicit tracking facts; unconfigured rows remain unconfigured. */
export function readRunSpecification(row: unknown): RunSpecification | undefined {
  if (row == null) return undefined
  if (!isRecord(row)) throw new Error('Run specification must be a record')

  const { specification, specEtag, specRevision, acknowledgedSpecEtag, acknowledgedSpecRevision } = row
  if ([specification, specEtag, specRevision, acknowledgedSpecEtag, acknowledgedSpecRevision]
    .every(value => value == null)) return undefined

  const target = { specification, specEtag, specRevision }
  if (!isSpecificationVersion(target)) throw new Error('Invalid Run specification version')

  if (acknowledgedSpecEtag == null && acknowledgedSpecRevision == null) return target
  if (!isStrongEtag(acknowledgedSpecEtag) || !isRevision(acknowledgedSpecRevision)
    || acknowledgedSpecRevision > target.specRevision
    || (acknowledgedSpecRevision === target.specRevision && acknowledgedSpecEtag !== target.specEtag)) {
    throw new Error('Invalid Run specification acknowledgement')
  }

  return { ...target, acknowledgedSpecEtag, acknowledgedSpecRevision }
}

/** Observe a trusted document response. Fetching and document authorization belong to the host. */
export function observeSpecification(
  previous: RunSpecification | undefined,
  document: Pick<SpecificationVersion, 'specification' | 'specEtag'>,
): RunSpecification {
  if (!isRecord(document) || !isSpecificationUri(document.specification) || !isStrongEtag(document.specEtag)) {
    throw new Error('Invalid observed specification document')
  }
  const { specification, specEtag } = document
  if (previous === undefined) return { specification, specEtag, specRevision: 1 }

  const current = readRunSpecification(previous)
  if (!current) throw new Error('Missing previous specification version')
  if (current.specification !== specification) throw new Error('Cannot switch the Run specification document')
  if (current.specEtag === specEtag) return current
  if (current.specRevision === Number.MAX_SAFE_INTEGER) throw new Error('Specification revision overflow')

  return { ...current, specEtag, specRevision: current.specRevision + 1 }
}

/** Compare complete versions within the same Run, including the sequence after A → B → A. */
export function sameSpecificationVersion(left: unknown, right: unknown): boolean {
  return isSpecificationVersion(left) && isSpecificationVersion(right)
    && left.specification === right.specification
    && left.specEtag === right.specEtag
    && left.specRevision === right.specRevision
}

/** The host must authorize the original execution attempt before recording its acknowledgement. */
export function acknowledgeSpecification(
  current: RunSpecification,
  expected: SpecificationVersion,
): RunSpecification {
  const target = readRunSpecification(current)
  if (!target || !sameSpecificationVersion(target, expected)) {
    throw new Error('Acknowledgement does not match the current specification version')
  }
  return {
    ...target,
    acknowledgedSpecEtag: target.specEtag,
    acknowledgedSpecRevision: target.specRevision,
  }
}

export function isSpecificationAcknowledged(current: unknown): boolean {
  return isSpecificationVersion(current) && isRecord(current)
    && current.acknowledgedSpecEtag === current.specEtag
    && current.acknowledgedSpecRevision === current.specRevision
}
