import { id, object, podTable, string, timestamp } from '@undefineds.co/drizzle-solid'
import { DCTerms, UDFS } from './namespaces'

/**
 * Source repository identity, stored at `/.data/repositories/{key}.ttl`.
 *
 * Shape follows docs/agent-runtime-model.md (Repository). The subject is a Pod
 * resource, never a GitHub URL or a local path. Remotes and provider details go
 * in `metadata`. Device-local facts (source directory, prepare commands, copy
 * limits) are not modelled here.
 */
export const repositoryResource = podTable(
  'repository',
  {
    id: id('id').default('{key}.ttl'),
    title: string('title').predicate(DCTerms.title).notNull(),
    defaultBranch: string('defaultBranch').predicate(UDFS.defaultBranch),
    metadata: object('metadata').predicate(UDFS.metadata),
    createdAt: timestamp('createdAt').predicate(DCTerms.created).notNull().defaultNow(),
    updatedAt: timestamp('updatedAt').predicate(DCTerms.modified).notNull().defaultNow(),
  },
  {
    base: '/.data/repositories/',
    sparqlEndpoint: '/.data/repositories/-/sparql',
    type: UDFS.Repository,
    namespace: UDFS,
  },
)

export type RepositoryRow = typeof repositoryResource.$inferSelect
export type RepositoryInsert = typeof repositoryResource.$inferInsert
export type RepositoryUpdate = typeof repositoryResource.$inferUpdate
