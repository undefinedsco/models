import { id, podTable, string, text, timestamp, uri } from '@undefineds.co/drizzle-solid'
import { DCTerms, SIOC, UDFS } from './namespaces'
import { createResourceRepositoryDescriptor } from './repository'

export const WikiPageStatus = {
  ACTIVE: 'active',
  RETIRED: 'retired',
} as const

export type WikiPageStatusValue = (typeof WikiPageStatus)[keyof typeof WikiPageStatus]

/**
 * Card of one wiki page, stored at `/.data/wiki-pages/{key}.ttl`.
 *
 * The Markdown document holds everything there is to read, including links to
 * other pages and to its sources. The card only holds what has to be found,
 * sorted or reminded of.
 */
export const wikiPageResource = podTable(
  'wikiPage',
  {
    id: id('id').default('{key}.ttl'),

    title: string('title').predicate(DCTerms.title).notNull(),
    // One line for the index that every session loads.
    summary: text('summary').predicate(DCTerms.abstract),
    document: uri('document').predicate(DCTerms.source).notNull(),
    // The existing resource this page is about, e.g. a contact.
    about: uri('about').predicate(SIOC.about),
    // Set for pages of a project; the owner's own pages have none.
    workspace: uri('workspace').predicate(UDFS.workspace),
    status: string('status').predicate(UDFS.status).notNull().default(WikiPageStatus.ACTIVE),
    dueAt: timestamp('dueAt').predicate(UDFS.dueAt),

    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
  },
  {
    base: '/.data/wiki-pages/',
    sparqlEndpoint: '/.data/wiki-pages/-/sparql',
    type: UDFS.WikiPage,
    namespace: UDFS,
  },
)

export const wikiPageRepository = createResourceRepositoryDescriptor({
  namespace: 'wikiPages',
  resource: wikiPageResource,
})

export type WikiPageRow = typeof wikiPageResource.$inferSelect
export type WikiPageInsert = typeof wikiPageResource.$inferInsert
export type WikiPageUpdate = typeof wikiPageResource.$inferUpdate
