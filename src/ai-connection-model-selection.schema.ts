import { id, podTable, uri } from '@undefineds.co/drizzle-solid'
import { UDFS } from './namespaces'

export const AI_CONNECTION_MODEL_SELECTION_STORAGE = {
  base: '/settings/providers/connection-model-selections/',
  sparqlEndpoint: '/settings/providers/-/sparql',
} as const

export const AI_CONNECTION_MODEL_SELECTION_ID_PATTERN = '{key}.ttl'

export const AI_CONNECTION_MODEL_SELECTION_ENTRY_ID_PATTERN = '{selectionRef.doc}#{key}'

/**
 * One model selection marker per AI connection.
 *
 * `connectionRef` is an opaque exact identity: either a credential resource IRI
 * or a scope-bound host identity URI. It deliberately has no `.link(...)` to
 * the credential table, because not every connection identity is a credential
 * row.
 *
 * A missing row means the adapter may use provider defaults. An existing row is
 * the explicit selection marker; its selected models are the entry rows in the
 * same connection document. A marker with zero entries is an explicit empty
 * selection.
 */
export const aiConnectionModelSelectionResource = podTable('aiConnectionModelSelection', {
  id: id('id').default(AI_CONNECTION_MODEL_SELECTION_ID_PATTERN),
  connectionRef: uri('connectionRef').predicate(UDFS.connectionRef).notNull(),
}, {
  base: AI_CONNECTION_MODEL_SELECTION_STORAGE.base,
  sparqlEndpoint: AI_CONNECTION_MODEL_SELECTION_STORAGE.sparqlEndpoint,
  type: UDFS.AIConnectionModelSelection,
  namespace: UDFS,
})

/**
 * One distinct model selected for an AI connection.
 *
 * Entries are scalar URI relations rather than an RDF array so each model link
 * is an exact NamedNode on INSERT. `selectionRef` places every entry in its
 * connection's selection document via the default id template.
 */
export const aiConnectionModelSelectionEntryResource = podTable('aiConnectionModelSelectionEntry', {
  id: id('id').default(AI_CONNECTION_MODEL_SELECTION_ENTRY_ID_PATTERN),
  selectionRef: uri('selectionRef').predicate(UDFS.selectionRef).notNull().link('aiConnectionModelSelection'),
  modelRef: uri('modelRef').predicate(UDFS.hasModel).notNull().link('aiModel'),
}, {
  base: AI_CONNECTION_MODEL_SELECTION_STORAGE.base,
  sparqlEndpoint: AI_CONNECTION_MODEL_SELECTION_STORAGE.sparqlEndpoint,
  type: UDFS.AIConnectionModelSelectionEntry,
  namespace: UDFS,
})

export type AIConnectionModelSelectionRow = typeof aiConnectionModelSelectionResource.$inferSelect
export type AIConnectionModelSelectionInsert = typeof aiConnectionModelSelectionResource.$inferInsert
export type AIConnectionModelSelectionUpdate = typeof aiConnectionModelSelectionResource.$inferUpdate
export type AIConnectionModelSelectionEntryRow = typeof aiConnectionModelSelectionEntryResource.$inferSelect
export type AIConnectionModelSelectionEntryInsert = typeof aiConnectionModelSelectionEntryResource.$inferInsert
export type AIConnectionModelSelectionEntryUpdate = typeof aiConnectionModelSelectionEntryResource.$inferUpdate
