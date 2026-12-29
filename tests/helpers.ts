import type { Context } from '@deepseek-ai/cordis'
import { agentEvents, type Agent, type PreStepDecision } from '@deepseek-ai/dsh-agent'

export function mockAgent(id: string, subagentDepth = 0): Agent {
  return {
    id,
    options: { subagentDepth },
    session: { header: {} },
    status: 'running',
  } as unknown as Agent
}

export interface MockSettingsState {
  value: { maxDepth: number; maxActiveSubagents: number }
  writes: Array<{ ns: string; ops: readonly unknown[] }>
  failWrites?: boolean
}

export function mockSettings(ctx: Context, initial: number, initialDepth = 1): MockSettingsState {
  const state: MockSettingsState = {
    value: { maxDepth: initialDepth, maxActiveSubagents: initial },
    writes: [],
  }
  const service = {
    describe: () => [{ ns: 'subagent', value: { ...state.value } }],
    mutate: async (ns: string, ops: readonly unknown[]) => {
      state.writes.push({ ns, ops })
      if (state.failWrites) throw new Error('settings unavailable')
      for (const op of ops) {
        const candidate = op as { op?: string; path?: string[]; value?: number }
        if (candidate.op !== 'set' || candidate.path?.length !== 1) continue
        if (candidate.path[0] === 'maxDepth') state.value.maxDepth = candidate.value as number
        if (candidate.path[0] === 'maxActiveSubagents') state.value.maxActiveSubagents = candidate.value as number
      }
    },
  }
  ctx.provide('settings', service as never)
  return state
}

export function mockDefaultModel(ctx: Context, model: string): void {
  ctx.provide('agentDefaultModel', { currentSelection: () => ({ provider: 'omlx', model }) } as never)
}

export function step(
  ctx: Context,
  agent: Agent,
  model: string,
  next: () => Promise<PreStepDecision> = () => Promise.resolve({ kind: 'enter', messages: [] }),
): Promise<PreStepDecision> {
  const payload = {
    agent,
    messages: [],
    turn: 1,
    step: 1,
    signal: new AbortController().signal,
    modelSelection: { provider: 'omlx', model },
  }
  return agentEvents(ctx, agent).waterfall('agent/pre-step', payload, next)
}

export function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}
