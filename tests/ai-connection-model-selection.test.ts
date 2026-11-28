import { drizzle } from '@undefineds.co/drizzle-solid'
import { describe, expect, it } from 'vitest'
import {
  aiConnectionModelSelectionEntryResource,
  aiConnectionModelSelectionResource,
} from '../src/ai-connection-model-selection.schema'
import { aiModelResource } from '../src/ai-model.schema'
import { aiProviderResource } from '../src/ai-provider.schema'
import { UDFS } from '../src/namespaces'

const POD = 'https://pod.example/alice/'

function makeDatabase() {
  return drizzle({
    info: { isLoggedIn: true, webId: POD + 'profile/card#me' },
    fetch: async () => { throw new Error('The contract test does not make network requests') },
  }, {
    podUrl: POD,
    schema: {
      aiConnectionModelSelection: aiConnectionModelSelectionResource,
      aiConnectionModelSelectionEntry: aiConnectionModelSelectionEntryResource,
      aiModel: aiModelResource,
      aiProvider: aiProviderResource,
    },
    autoConnect: false,
    resourcePreparation: 'off',
  })
}

function sparql(query: string | { query: string }): string {
  return typeof query === 'string' ? query : query.query
}

describe('AI connection model choices', () => {
  it('writes exact model IRIs as scalar RDF references in the connection’s own document', () => {
    const database = makeDatabase()
    const id = aiConnectionModelSelectionResource.buildId({ id: 'first' })
    const selectionRef = aiConnectionModelSelectionResource.buildIri(POD, { id })
    const credentialRef = POD + 'settings/credentials.ttl#first'
    const marker = sparql(database.insert(aiConnectionModelSelectionResource).values({
      id,
      connectionRef: credentialRef,
    }).toSPARQL())
    expect(marker).toContain(`<${UDFS.connectionRef}> <${credentialRef}>`)

    for (const name of ['one', 'two']) {
      const modelRef = aiModelResource.buildIri(POD, { id: `openai.ttl#${name}` })
      const entryId = aiConnectionModelSelectionEntryResource.buildId({ id: name, selectionRef })
      expect(entryId).toBe(`${selectionRef}#${name}`)
      const entry = sparql(database.insert(aiConnectionModelSelectionEntryResource).values({
        id: entryId,
        selectionRef,
        modelRef,
      }).toSPARQL())
      expect(entry).toContain(`GRAPH <${selectionRef}>`)
      expect(entry).toContain(`<${selectionRef}#${name}>`)
      expect(entry).toContain(`<${UDFS.selectionRef}> <${selectionRef}>`)
      expect(entry).toContain(`<${UDFS.hasModel}> <${modelRef}>`)
    }
  })

  it('represents an explicit empty choice without changing the legacy provider model query', () => {
    const database = makeDatabase()
    const hostReference = 'urn:example:owned-execution-host:scope-connection'
    const empty = sparql(database.insert(aiConnectionModelSelectionResource).values({
      id: aiConnectionModelSelectionResource.buildId({ id: 'empty' }),
      connectionRef: hostReference,
    }).toSPARQL())
    expect(empty).toContain(`<${UDFS.AIConnectionModelSelection}>`)
    expect(empty).toContain(`<${UDFS.connectionRef}> <${hostReference}>`)
    expect(empty).not.toContain(`<${UDFS.hasModel}>`)

    const providers = sparql(database.select().from(aiProviderResource).toSPARQL())
    expect(providers).toContain(`<${UDFS.Provider}>`)
    expect(providers).toContain(`<${UDFS.hasModel}> ?hasModel`)
    expect(providers).not.toContain(`<${UDFS.connectionRef}>`)
  })
})
