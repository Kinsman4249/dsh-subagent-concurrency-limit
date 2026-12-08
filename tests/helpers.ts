import assert from 'node:assert/strict'
import type { Context } from '@deepseek-ai/cordis'
import { agentEvents, type Agent, type PreStepDecision } from '@deepseek-ai/dsh-agent'
import type { ToolDispatchExecution, ToolExecutionResult } from '@deepseek-ai/dsh-tools'
import { SubagentRunId, type SubagentRunInfo } from '@deepseek-ai/dsh-subagent'

export function mockAgent(id: string, subagentDepth = 0): Agent {
  return {
    id,
    options: { subagentDepth },
    session: { header: {} },
    status: 'running',
  } as unknown as Agent
}

function status(ctx: Context, agent: Agent, value: 'idle' | 'running'): void {
  ctx.emit(ctx as never, 'agent/status', { agent, status: value })
}

export function step(
  ctx: Context,
  agent: Agent,
  entered: string[],
  signal: AbortSignal = new AbortController().signal,
  next: () => Promise<PreStepDecision> = () => {
    entered.push(String(agent.id))
    return Promise.resolve({ kind: 'enter', messages: [] })
  },
): Promise<PreStepDecision> {
  status(ctx, agent, 'running')
  // Harness 0.2.2 requires `modelSelection`, which the 0.2.0 payload type does
  // not declare. Passing a variable skips the excess property check, so one
  // payload typechecks against both.
  const payload = {
    messages: [],
    turn: 1,
    step: 1,
    signal,
    modelSelection: { provider: 'mock', model: 'mock' },
  }
  return agentEvents(ctx, agent).waterfall('agent/pre-step', payload, next)
}

export function finishTurn(ctx: Context, agent: Agent): void {
  status(ctx, agent, 'idle')
}

interface ToolCallOptions {
  name?: string
  signal?: AbortSignal
  start?: boolean
  deferStart?: boolean
  error?: Error
  local?: boolean
  childId?: string
  onExecute?: () => void
}

export function toolCall(
  ctx: Context,
  agent: Agent,
  runId: string,
  entered: string[],
  options: ToolCallOptions = {},
): Promise<ToolExecutionResult> {
  const exec = {
    name: options.name ?? 'subagent',
    agent,
    signal: options.signal ?? new AbortController().signal,
  } as ToolDispatchExecution
  return ctx.waterfall(ctx as never, 'tools/execute', exec, (): Promise<ToolExecutionResult> => {
    entered.push(runId)
    options.onExecute?.()
    if (options.start !== false) {
      // `deferStart` schedules the publish after the tool returns, like a
      // background job, while keeping the tool call's async context alive.
      const emitStart = () => {
        startRun(
          ctx,
          runInfo(runId, agent.id, mockAgent(options.childId ?? `child-${runId}`).id, options.local !== false),
        )
      }
      if (options.deferStart) setTimeout(emitStart, 0)
      else emitStart()
    }
    if (options.error !== undefined) return Promise.reject(options.error)
    return Promise.resolve({ isError: false, value: {}, content: [] })
  })
}

function runInfo(runId: string, parentSessionId: Agent['id'], id: Agent['id'], local: boolean): SubagentRunInfo {
  // Harness 0.2.2 requires `parentSessionId`, which the 0.2.0 type does not
  // declare. Returning a variable skips the excess property check, so one
  // value typechecks against both.
  const info = {
    runId: SubagentRunId(runId),
    provider: local ? 'spawn' : 'remote',
    parentSessionId,
    id,
    local,
  }
  return info
}

const published = new WeakMap<Context, Map<string, SubagentRunInfo>>()

function startRun(ctx: Context, info: SubagentRunInfo): void {
  let runs = published.get(ctx)
  if (runs === undefined) {
    runs = new Map()
    published.set(ctx, runs)
  }
  runs.set(String(info.runId), info)
  ctx.emit(ctx as never, 'subagent/start', info)
}

export function startLocalRun(ctx: Context, runId: string, agentId: Agent['id']): void {
  startRun(ctx, runInfo(runId, mockAgent(`parent-${runId}`).id, agentId, true))
}

export function endRun(ctx: Context, runId: string): void {
  const run = published.get(ctx)?.get(runId)
  assert.ok(run, `run ${runId} was published`)
  published.get(ctx)?.delete(runId)
  ctx.emit(ctx as never, 'subagent/end', { ...run, stopReason: 'completed' })
}
