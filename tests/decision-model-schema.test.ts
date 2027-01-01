import { describe, expect, it } from 'vitest'
import {
  AI_MODEL_CAPABILITY,
  AI_MODEL_CLASS,
  AI_MODEL_CLASS_DEFAULT_CAPABILITY,
  AI_MODEL_WORKLOAD_REQUIREMENT,
  UDFS,
  aiConfigResource,
  isAIModelEligibleForWorkload,
  selectAIModelForWorkload,
  toAIModelCapabilityUri,
  toAIModelClassName,
  toAIModelClassUri,
} from '../src'

describe('DecisionModel schema and vocabulary', () => {
  it('registers DecisionModel, DecisionCapability, and aiConfig.decisionModel', () => {
    expect(AI_MODEL_CLASS.decision).toBe(UDFS.DecisionModel)
    expect(AI_MODEL_CAPABILITY.decision).toBe(UDFS.DecisionCapability)
    expect(AI_MODEL_CLASS_DEFAULT_CAPABILITY[AI_MODEL_CLASS.decision]).toBe(AI_MODEL_CAPABILITY.decision)
    expect(AI_MODEL_WORKLOAD_REQUIREMENT.decisionModel).toBe(AI_MODEL_CAPABILITY.decision)
    const columns = ((aiConfigResource as any)?._?.columns ?? (aiConfigResource as any)?.columns) as Record<string, any>
    expect(columns.decisionModel).toBeDefined()
  })

  it('normalizes decision class and capability aliases', () => {
    expect(toAIModelClassUri('decision')).toBe(UDFS.DecisionModel)
    expect(toAIModelClassUri('judge')).toBe(UDFS.DecisionModel)
    expect(toAIModelClassUri('adjudication')).toBe(UDFS.DecisionModel)
    expect(toAIModelClassName(UDFS.DecisionModel)).toBe('decision')
    expect(toAIModelCapabilityUri('decision')).toBe(UDFS.DecisionCapability)
  })

  it('selects only decision-eligible active models for decisionModel workload', () => {
    const decisionByClass = { id: 'urn:m:dec-class', status: 'active', rdfType: UDFS.DecisionModel, capabilities: [] }
    const decisionByCap = { id: 'urn:m:dec-cap', status: 'active', rdfType: UDFS.ChatModel, capabilities: [UDFS.DecisionCapability] }
    const chatOnly = { id: 'urn:m:chat', status: 'active', rdfType: UDFS.ChatModel, capabilities: [UDFS.ChatCapability] }
    const inactiveDecision = { id: 'urn:m:dec-off', status: 'inactive', rdfType: UDFS.DecisionModel, capabilities: [] }

    expect(isAIModelEligibleForWorkload(decisionByClass, 'decisionModel')).toBe(true)
    expect(isAIModelEligibleForWorkload(decisionByCap, 'decisionModel')).toBe(true)
    expect(isAIModelEligibleForWorkload(chatOnly, 'decisionModel')).toBe(false)

    expect(selectAIModelForWorkload({
      config: { decisionModel: 'urn:m:dec-class' },
      models: [chatOnly, decisionByClass],
      workload: 'decisionModel',
    })).toBe(decisionByClass)

    expect(selectAIModelForWorkload({
      config: { decisionModel: 'urn:m:dec-cap' },
      models: [chatOnly, decisionByCap],
      workload: 'decisionModel',
    })).toBe(decisionByCap)

    expect(selectAIModelForWorkload({
      config: { decisionModel: 'urn:m:chat' },
      models: [chatOnly],
      workload: 'decisionModel',
    })).toBeUndefined()

    expect(selectAIModelForWorkload({
      config: { decisionModel: 'urn:m:dec-off' },
      models: [inactiveDecision],
      workload: 'decisionModel',
    })).toBeUndefined()
  })
})
