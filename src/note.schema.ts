import { eq, id, podTable, string, text, timestamp, uri } from '@undefineds.co/drizzle-solid'
import { DCTerms, SCHEMA, SIOC, UDFS } from './namespaces'
import { createResourceRepositoryDescriptor } from './repository'

export const NOTE_KIND = 'note' as const

export const NoteStatus = {
  SETTLED: 'settled',
  /** It matters, but what it means is still open. */
  UNSETTLED: 'unsettled',
} as const

export type NoteStatusValue = (typeof NoteStatus)[keyof typeof NoteStatus]

/**
 * One thing that matters to the Pod owner, stored at
 * `/.data/notes/{yyyy}/{MM}/{dd}.ttl#{key}`.
 *
 * There is no separate memory: everything in the Pod is what agents may
 * remember. A note is for what is not already there as a message, task, contact,
 * file or another resource. It is free text, so nothing is lost because no type
 * fits it. `description` is the writer's summary and `quote` the owner's own
 * words. A note is about at most one thing; several things become several notes.
 * A note that no longer holds stays and points to the one that replaced it. It
 * helps to understand the owner and never grants anything.
 */
export const noteResource = podTable(
  'note',
  {
    id: id('id').default('{yyyy}/{MM}/{dd}.ttl#{key}'),

    noteKind: string('noteKind').predicate(UDFS.noteKind).notNull().default(NOTE_KIND),
    description: text('description').predicate(DCTerms.description).notNull(),
    quote: text('quote').predicate(SCHEMA.text),
    // Where it was said, usually a message.
    source: uri('source').predicate(DCTerms.source).notNull(),
    about: uri('about').predicate(SIOC.about),
    status: string('status').predicate(UDFS.status).notNull().default(NoteStatus.SETTLED),
    replacedBy: uri('replacedBy').predicate(DCTerms.isReplacedBy),
    // The owner's WebID when they asked for it, otherwise the agent that wrote it.
    creator: uri('creator').predicate(DCTerms.creator).notNull(),

    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
  },
  {
    base: '/.data/notes/',
    sparqlEndpoint: '/.data/notes/-/sparql',
    type: UDFS.Note,
    namespace: UDFS,
  },
)

export const noteRepository = createResourceRepositoryDescriptor({
  namespace: 'notes',
  resource: noteResource,
  filter: ({ resource }) => eq(resource.noteKind, NOTE_KIND),
})

export type NoteRow = typeof noteResource.$inferSelect
export type NoteInsert = typeof noteResource.$inferInsert
export type NoteUpdate = typeof noteResource.$inferUpdate
