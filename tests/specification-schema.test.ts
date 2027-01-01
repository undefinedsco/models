import { describe, expect, it } from 'vitest'
import { drizzle, type AnyPodResource, type PodColumn } from '@undefineds.co/drizzle-solid'
import { Parser } from 'n3'
import {
  DCTerms,
  DeliveryVocab,
  deliveryDescriptor,
  deliveryResource,
  EvidenceVocab,
  evidenceDescriptor,
  evidenceResource,
  issueResource,
  ReportVocab,
  reportDescriptor,
  reportResource,
  RunVocab,
  runDescriptor,
  runResource,
  TaskVocab,
  taskDescriptor,
  taskResource,
  type PodModelFieldDescriptor,
  UDFS,
} from '../src'

const specification = 'https://pod.example/specifications/acceptance.md'
const createdAt = new Date('2026-05-18T01:02:03.000Z')
const versionFields = ['specification', 'specEtag', 'specRevision']
const acknowledgementFields = ['acknowledgedSpecEtag', 'acknowledgedSpecRevision']
const values: Record<string, string | number> = {
  specification,
  specEtag: '"https://pod.example/version/target"',
  specRevision: 3,
  acknowledgedSpecEtag: '"https://pod.example/version/previous"',
  acknowledgedSpecRevision: 2,
}
const cases = [
  { name: 'Task', resource: taskResource, vocab: TaskVocab, descriptor: taskDescriptor, fields: ['specification'], base: '/.data/task/', expectedId: 'index.ttl#record' },
  { name: 'Run', resource: runResource, vocab: RunVocab, descriptor: runDescriptor, fields: [...versionFields, ...acknowledgementFields], base: '/.data/', expectedId: 'chat/default/2026/05/18/runs.ttl#record' },
  { name: 'Evidence', resource: evidenceResource, vocab: EvidenceVocab, descriptor: evidenceDescriptor, fields: versionFields, base: '/.data/', expectedId: 'evidence/2026/05/18.ttl#record' },
  { name: 'Report', resource: reportResource, vocab: ReportVocab, descriptor: reportDescriptor, fields: versionFields, base: '/.data/', expectedId: 'chat/default/2026/05/18/reports.ttl#record' },
]

const fieldType = (field: string) => field === 'specification' ? 'uri' : field.endsWith('Revision') ? 'integer' : 'string'

function columnsOf(resource: AnyPodResource): Record<string, PodColumn> {
  return resource._.columns ?? resource.columns
}

async function insertTriples(resource: AnyPodResource, fields: Record<string, unknown>) {
  let patch = ''
  const db = drizzle({
    info: { isLoggedIn: true, webId: 'https://pod.example/profile/card#me', podUrl: 'https://pod.example/' },
    fetch: async (_input, init) => {
      if (init?.method !== 'PATCH') throw new Error(`Unexpected request: ${init?.method}`)
      patch = String(init.body)
      return new Response(null, { status: 204 })
    },
  }, { disableInteropDiscovery: true, resourcePreparation: 'off', podUrl: 'https://pod.example/' })
  await db.insert(resource).values({
    id: 'https://pod.example/.data/records.ttl#record',
    instruction: 'Complete the task',
    workspace: 'https://pod.example/workspaces/default/',
    thread: 'https://pod.example/.data/chat/default/index.ttl#thread',
    runner: 'test-runner',
    evidenceKind: 'test',
    reportKind: 'review',
    about: 'https://pod.example/.data/task/index.ttl#task',
    summary: 'Reviewed delivery',
    createdAt,
    updatedAt: createdAt,
    ...fields,
  }).execute()
  expect(patch).toMatch(/^INSERT DATA\s*\{/)
  return new Parser().parse(patch.replace(/^INSERT DATA\s*\{/, '').replace(/\}\s*$/, ''))
}

describe.each(cases)('$name specification schema', ({ resource, vocab, descriptor, fields, base, expectedId }) => {
  const fieldMetadata: Readonly<Record<string, PodModelFieldDescriptor>> = descriptor.fields

  it.each(fields)('aligns %s across the schema, workflow vocabulary and descriptor', (field) => {
    const predicate = UDFS[field]
    expect(predicate).toBe(`https://undefineds.co/ns#${field}`)
    expect(columnsOf(resource)[field]?.getPredicate(UDFS)).toBe(predicate)
    expect((vocab as Record<string, string>)[field]).toBe(predicate)
    expect(fieldMetadata[field]).toMatchObject({
      predicate,
      type: fieldType(field) === 'integer' ? 'number' : fieldType(field),
    })
  })

  it.each(fields)('keeps %s optional without supplying a default version', (field) => {
    const column = columnsOf(resource)[field]
    expect(column).toBeDefined()
    expect(column.options.required).not.toBe(true)
    expect(column.options.notNull).not.toBe(true)
    expect(column.options.defaultValue).toBeUndefined()
    expect(fieldMetadata[field]).toBeDefined()
    expect(fieldMetadata[field].required).not.toBe(true)
  })

  it.each(fields.filter((field) => !acknowledgementFields.includes(field)))('exposes %s for descriptor writes', (field) => {
    expect(descriptor.writableFields).toContain(field)
  })

  it.each(fields)('serializes %s with its required RDF term type and value', async (field) => {
    const triples = await insertTriples(resource, { [field]: values[field] })
    const objects = triples.filter((triple) => triple.predicate.value === UDFS[field]).map((triple) => triple.object)
    expect(objects).toHaveLength(1)
    if (field === 'specification') {
      expect(columnsOf(resource)[field].dataType).toBe('uri')
      expect(objects[0]).toMatchObject({ termType: 'NamedNode', value: specification })
    } else {
      const datatype = fieldType(field)
      expect(columnsOf(resource)[field].dataType).toBe(datatype)
      expect(objects[0]).toMatchObject({
        termType: 'Literal',
        value: String(values[field]),
        datatype: { value: `http://www.w3.org/2001/XMLSchema#${datatype}` },
      })
    }
  })

  it('writes ordinary records without inventing specification tracking facts', async () => {
    const triples = await insertTriples(resource, {})
    const predicates = triples.map((triple) => triple.predicate.value)
    for (const field of [...versionFields, ...acknowledgementFields]) {
      expect(predicates).not.toContain(UDFS[field])
    }
  })

  it('retains its default storage layout when a specification is supplied', () => {
    expect(resource.config.base).toBe(base)
    expect(resource.buildId({
      id: 'record',
      thread: 'https://pod.example/.data/chat/default/index.ttl#thread',
      createdAt,
      specification,
    })).toBe(expectedId)
  })

  it('keeps exact URI normalization unchanged when a specification is supplied', () => {
    const id = `https://pod.example${base}existing.ttl#record`
    const normalized = resource.buildId({ id, specification })
    expect(normalized).toBe(resource === taskResource ? 'task/existing.ttl#record' : 'existing.ttl#record')
    expect(normalized).toBe(resource.buildId({ id }))
  })
})

describe('specification ownership', () => {
  it.each(acknowledgementFields)('reserves %s for the trusted Run acknowledgement path', (field) => {
    expect(runDescriptor.writableFields).not.toContain(field)
  })

  it('keeps Task source separate from the authoritative specification', () => {
    expect(taskResource.source.getPredicate(UDFS)).toBe(DCTerms.source)
    expect(columnsOf(taskResource).specification?.getPredicate(UDFS)).toBe(UDFS.specification)
  })

  it('preserves the Issue document predicate', () => {
    expect(issueResource.document.getPredicate(UDFS)).toBe(DCTerms.source)
  })

  it.each(['specEtag', 'specRevision', ...acknowledgementFields])('does not store Run-owned %s on Task', (field) => {
    expect(columnsOf(taskResource)[field]).toBeUndefined()
  })

  it.each([evidenceResource, reportResource])('keeps executor acknowledgement off $name', (resource) => {
    for (const field of acknowledgementFields) expect(columnsOf(resource)[field]).toBeUndefined()
  })
})

describe('SuperAgent ownership and independent review', () => {
  const reviewerRun = 'https://pod.example/.data/chat/reviewer/2026/05/18/runs.ttl#review'
  const bindings = [
    { resource: taskResource, vocab: TaskVocab, descriptor: taskDescriptor, fields: [
      ['workKey', 'string', 'docs-v2'], ['workDigest', 'string', 'e'.repeat(64)],
    ] },
    { resource: deliveryResource, vocab: DeliveryVocab, descriptor: deliveryDescriptor, fields: [
      ['leaseExpiresAt', 'timestamp', createdAt.toISOString()], ['recoveryPending', 'boolean', true],
    ] },
    { resource: reportResource, vocab: ReportVocab, descriptor: reportDescriptor, fields: [
      ['reviewerRun', 'uri', reviewerRun], ['evidenceDigest', 'string', 'b'.repeat(64)],
    ] },
  ] as const

  for (const { resource, vocab, descriptor, fields } of bindings) {
    for (const [field, type, value] of fields) {
      it(`stores ${field} on the correct resource and reserves it for conditional writes`, async () => {
        const columns = columnsOf(resource)
        const descriptions: Readonly<Record<string, PodModelFieldDescriptor>> = descriptor.fields
        expect(columns[field]?.getPredicate(UDFS)).toBe(UDFS[field])
        expect((vocab as Record<string, string>)[field]).toBe(UDFS[field])
        expect(descriptions[field]).toMatchObject({ type, predicate: UDFS[field] })
        expect(descriptor.writableFields).not.toContain(field)
        const triples = await insertTriples(resource, { [field]: value })
        const objects = triples.filter(q => q.predicate.value === UDFS[field]).map(q => q.object)
        expect(objects).toHaveLength(1)
        expect(objects[0]).toMatchObject({ termType: type === 'uri' ? 'NamedNode' : 'Literal', value: String(value) })
        const legacy = await insertTriples(resource, {})
        expect(legacy.some(q => q.predicate.value === UDFS[field])).toBe(false)
      })
    }
  }

  it('relates the reviewer to a separate Run without replacing the target', () => {
    expect(reportDescriptor.fields.reviewerRun.references).toEqual({ resource: 'run', key: 'id' })
    expect(reportResource.run.getPredicate(UDFS)).toBe(UDFS.run)
    expect(runResource.leaseExpiresAt.getPredicate(UDFS)).toBe(UDFS.leaseExpiresAt)
  })
})
