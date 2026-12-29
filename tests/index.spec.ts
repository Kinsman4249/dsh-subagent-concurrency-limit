import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import type { PreStepDecision } from '@deepseek-ai/dsh-agent'
import { apply, DEFAULT_MODEL_LIMITS, limitForModel, resolveConfig } from '../src/index.ts'
import { flush, mockAgent, mockDefaultModel, mockSettings, step, type MockSettingsState } from './helpers.ts'

const DEEPSEEK = 'DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp'
const QWEN = 'Qwen4-35B-A3B-oQ8e-mtp'

describe('subagent model limit sync', () => {
  let ctx: Context
  let root: ReturnType<typeof mockAgent>
  let settings: MockSettingsState

  beforeEach(() => {
    ctx = new Context()
    root = mockAgent('root')
    settings = mockSettings(ctx, 8)
  })

  afterEach(() => ctx.fiber.dispose())

  it('defaults DeepSeek to 3, Qwen to 5, and unknown models to 3', () => {
    const config = resolveConfig()
    assert.equal(limitForModel(config, DEEPSEEK), 3)
    assert.equal(limitForModel(config, QWEN), 5)
    assert.equal(limitForModel(config, 'unknown-model'), 3)
    assert.equal(DEFAULT_MODEL_LIMITS[QWEN], 5)
  })

  it('merges user overrides over the cookbook defaults', () => {
    const config = resolveConfig({
      defaultMaxActiveSubagents: 2,
      modelLimits: { [DEEPSEEK]: 4, [QWEN]: 6 },
    })
    assert.equal(limitForModel(config, DEEPSEEK), 4)
    assert.equal(limitForModel(config, QWEN), 6)
    assert.equal(limitForModel(config, 'unknown-model'), 2)
  })

  it('rejects invalid limits and empty model keys', () => {
    assert.throws(() => resolveConfig({ defaultMaxActiveSubagents: 0 }), /positive safe integer/)
    assert.throws(() => resolveConfig({ modelLimits: { [QWEN]: 2.5 } }), /positive safe integer/)
    assert.throws(() => resolveConfig({ modelLimits: { '': 3 } }), /non-empty model ids/)
    assert.throws(() => resolveConfig({ modelLimits: [] as never }), /object mapping/)
  })

  it('syncs the default model on apply', async () => {
    mockDefaultModel(ctx, QWEN)
    apply(ctx)
    await flush()
    assert.equal(settings.value.maxActiveSubagents, 5)
    assert.equal(settings.writes.length, 1)
    assert.equal(settings.writes[0]?.ns, 'subagent')
  })

  it('syncs the root model before each step and skips unchanged writes', async () => {
    apply(ctx)
    await step(ctx, root, QWEN)
    assert.equal(settings.value.maxActiveSubagents, 5)
    await step(ctx, root, DEEPSEEK)
    assert.equal(settings.value.maxActiveSubagents, 3)
    assert.equal(settings.writes.length, 2)
    await step(ctx, root, DEEPSEEK)
    assert.equal(settings.writes.length, 2)
  })

  it('does not change the limit for non-root child turns', async () => {
    settings.value.maxActiveSubagents = 3
    apply(ctx)
    const child = mockAgent('child', 1)
    await step(ctx, child, QWEN)
    assert.equal(settings.value.maxActiveSubagents, 3)
    assert.equal(settings.writes.length, 0)
  })

  it('applies a user override at runtime', async () => {
    apply(ctx, { modelLimits: { [QWEN]: 4 } })
    await step(ctx, root, QWEN)
    assert.equal(settings.value.maxActiveSubagents, 4)
  })

  it('continues the step when the settings write fails', async () => {
    settings.failWrites = true
    apply(ctx)
    let entered = false
    const next = (): Promise<PreStepDecision> => {
      entered = true
      return Promise.resolve({ kind: 'enter', messages: [] })
    }
    await step(ctx, root, QWEN, next)
    assert.equal(entered, true)
    assert.equal(settings.writes.length, 1)
  })
})
