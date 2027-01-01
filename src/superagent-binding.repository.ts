import { definePodRepository } from './repository'
import {
  superAgentBindingResource,
  type SuperAgentBindingInsert,
  type SuperAgentBindingRow,
  type SuperAgentBindingUpdate,
} from './superagent-binding.schema'

export const superAgentBindingRepository = definePodRepository<
  typeof superAgentBindingResource,
  SuperAgentBindingRow,
  SuperAgentBindingInsert,
  SuperAgentBindingUpdate
>({
  namespace: 'superagent-binding',
  resource: superAgentBindingResource,
  searchableFields: ['sessionKey', 'harnessId', 'deviceId', 'nativeSessionId', 'title', 'status', 'alignmentStatus'],
  defaultSort: { field: 'updatedAt', direction: 'desc' },
})
