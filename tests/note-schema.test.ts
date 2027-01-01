import { drizzle } from '@undefineds.co/drizzle-solid'
import { describe, expect, it } from 'vitest'
import {
  DCTerms,
  NOTE_KIND,
  NoteStatus,
  SCHEMA,
  SIOC,
  UDFS,
  WikiPageStatus,
  noteResource,
  officialPodModelDescriptors,
  solidResources,
  wikiPageDescriptor,
  wikiPageResource,
} from '../src'

const pod = 'https://pod.example/'

function columnsOf(resource: unknown): Record<string, any> {
  return ((resource as any)?._?.columns ?? (resource as any)?.columns) as Record<string, any>
}

function predicateOf(resource: unknown, field: string): string {
  return columnsOf(resource)[field].getPredicate?.(UDFS) ?? ''
}

function requiredOf(resource: unknown): string[] {
  return Object.entries(columnsOf(resource))
    .filter(([name, column]) => name !== 'id' && column.options?.notNull && column.options?.defaultValue === undefined)
    .map(([name]) => name)
    .filter((name) => name !== 'createdAt' && name !== 'updatedAt')
}

function insertOf(resource: any, values: Record<string, unknown>): string {
  const offline = (async () => { throw new Error('no network in this test') }) as unknown as typeof fetch
  const db = drizzle({ fetch: offline, info: { webId: `${pod}profile/card#me`, isLoggedIn: true } } as never, { podUrl: pod } as never) as any
  return JSON.stringify(db.insert(resource).values(values).toSPARQL())
}

describe('notes', () => {
  const createdAt = new Date('2027-01-02T03:04:05.000Z')

  it('needs only a summary, where it was said and who wrote it', () => {
    expect((solidResources as any).noteResource).toBe(noteResource)
    expect(requiredOf(noteResource).sort()).toEqual(['creator', 'description', 'source'])
    expect(columnsOf(noteResource).noteKind.options.defaultValue).toBe(NOTE_KIND)
    expect(columnsOf(noteResource).status.options.defaultValue).toBe(NoteStatus.SETTLED)
  })

  it('keeps the words of the owner apart from the summary', () => {
    expect(predicateOf(noteResource, 'description')).toBe(DCTerms.description)
    expect(predicateOf(noteResource, 'quote')).toBe(SCHEMA.text)
  })

  it('is filed by day, and never by what it is about', () => {
    expect(noteResource.buildId({ id: 'n1', createdAt })).toBe('2027/01/02.ttl#n1')
    expect(noteResource.resolveUri('2027/01/02.ttl#n1')).toBe('/.data/notes/2027/01/02.ttl#n1')
  })

  it('writes its links as links', () => {
    const query = insertOf(noteResource, {
      id: '2027/01/02.ttl#n1', description: '老王不吃辣', quote: '老王不吃辣，上次因为这个不高兴', createdAt, updatedAt: createdAt,
      source: `${pod}chat/1/messages.ttl#m1`, about: `${pod}.data/contacts/laowang.ttl`, creator: `${pod}agents/__secretary__/`,
      replacedBy: `${pod}.data/notes/2027/01/03.ttl#n2`,
    })
    for (const link of ['chat/1/messages.ttl#m1', '.data/contacts/laowang.ttl', 'agents/__secretary__/', '.data/notes/2027/01/03.ttl#n2']) {
      expect(query).toContain(`<${pod}${link}>`)
    }
    expect(query).toContain(UDFS.Note)
  })
})

describe('wiki pages', () => {
  it('have a card with a title and a document, whoever they are about', () => {
    expect((solidResources as any).wikiPageResource).toBe(wikiPageResource)
    expect(requiredOf(wikiPageResource).sort()).toEqual(['document', 'title'])
    expect(columnsOf(wikiPageResource).status.options.defaultValue).toBe(WikiPageStatus.ACTIVE)
    expect(wikiPageResource.resolveUri('laowang.ttl')).toBe('/.data/wiki-pages/laowang.ttl')
    expect(predicateOf(wikiPageResource, 'about')).toBe(SIOC.about)
  })

  it('can be discovered with the same predicates', () => {
    expect(officialPodModelDescriptors).toContain(wikiPageDescriptor)
    for (const field of wikiPageDescriptor.writableFields ?? []) {
      expect((wikiPageDescriptor.fields as any)[field].predicate).toBe(predicateOf(wikiPageResource, field))
    }
  })
})
