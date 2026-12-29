import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import type { PreStepDecision } from '@deepseek-ai/dsh-agent'
import { apply, Config, DEFAULT_MODEL_LIMITS, limitForModel, resolveConfig } from '../src/index.ts'
import { flush, mockAgent, mockDefaultModel, mockSettings, step, type MockSettingsState } from './helpers.ts'

const DEEPSEEK = 'DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp'
const QWEN = 'Qwen4-35B-A3B-oQ8e-mtp'

describe('Model Concurrency Limit sync', () => {
  let ctx: Context
  let root: ReturnType<typeof mockAgent>
  let settings: MockSettingsState

  beforeEach(() => {
    ctx = new Context()
    root = mockAgent('root')
    settings = mockSettings(ctx, 8)
  })

  afterEach(() => ctx.fiber.dispose())

  it('exports a Config schema whose parsed defaults drive the resolver', () => {
    const parsed = Config({} as never)
    const config = resolveConfig(parsed as never)
    assert.deepEqual(limitForModel(config, DEEPSEEK), { maxDepth: 1, maxActiveSubagents: 3 })
    assert.deepEqual(limitForModel(config, 'unknown-model'), { maxDepth: 1, maxActiveSubagents: 3 })
  })

  it('defaults DeepSeek to depth 1 / parallelism 3, Qwen to 1 / 5, unknown to 1 / 3', () => {
    const config = resolveConfig()
    assert.deepEqual(limitForModel(config, DEEPSEEK), { maxDepth: 1, maxActiveSubagents: 3 })
    assert.deepEqual(limitForModel(config, QWEN), { maxDepth: 1, maxActiveSubagents: 5 })
    assert.deepEqual(limitForModel(config, 'unknown-model'), { maxDepth: 1, maxActiveSubagents: 3 })
    assert.deepEqual(DEFAULT_MODEL_LIMITS[QWEN], { maxDepth: 1, maxActiveSubagents: 5 })
  })

  it('merges partial user overrides over cookbook defaults', () => {
    const config = resolveConfig({
      defaultMaxDepth: 2,
      defaultMaxActiveSubagents: 2,
      modelLimits: {
        [DEEPSEEK]: { maxActiveSubagents: 4 },
        [QWEN]: { maxDepth: 3, maxActiveSubagents: 6 },
        'custom-model': { maxDepth: 2, maxActiveSubagents: 7 },
      },
    })
    assert.deepEqual(limitForModel(config, DEEPSEEK), { maxDepth: 1, maxActiveSubagents: 4 })
    assert.deepEqual(limitForModel(config, QWEN), { maxDepth: 3, maxActiveSubagents: 6 })
    assert.deepEqual(limitForModel(config, 'custom-model'), { maxDepth: 2, maxActiveSubagents: 7 })
    assert.deepEqual(limitForModel(config, 'unknown-model'), { maxDepth: 2, maxActiveSubagents: 2 })
  })

  it('rejects invalid limits and malformed model maps', () => {
    assert.throws(() => resolveConfig({ defaultMaxDepth: -1 }), /defaultMaxDepth/)
    assert.throws(() => resolveConfig({ defaultMaxActiveSubagents: 0 }), /defaultMaxActiveSubagents/)
    assert.throws(() => resolveConfig({ modelLimits: { [QWEN]: { maxDepth: 1.5 } } }), /maxDepth/)
    assert.throws(() => resolveConfig({ modelLimits: { [QWEN]: { maxActiveSubagents: 0 } } }), /maxActiveSubagents/)
    assert.throws(() => resolveConfig({ modelLimits: { '': { maxDepth: 1 } } }), /non-empty model ids/)
    assert.throws(() => resolveConfig({ modelLimits: [] as never }), /must be an object/)
  })

  it('syncs both default-model limits on apply', async () => {
    mockDefaultModel(ctx, QWEN)
    apply(ctx, { modelLimits: { [QWEN]: { maxDepth: 2, maxActiveSubagents: 5 } } })
    await flush()
    assert.deepEqual(settings.value, { maxDepth: 2, maxActiveSubagents: 5 })
    assert.equal(settings.writes.length, 1)
    assert.equal(settings.writes[0]?.ns, 'subagent')
  })

  it('syncs the root model before each step and skips unchanged writes', async () => {
    apply(ctx, { modelLimits: { [QWEN]: { maxDepth: 2, maxActiveSubagents: 5 } } })
    await step(ctx, root, QWEN)
    assert.deepEqual(settings.value, { maxDepth: 2, maxActiveSubagents: 5 })
    await step(ctx, root, DEEPSEEK)
    assert.deepEqual(settings.value, { maxDepth: 1, maxActiveSubagents: 3 })
    assert.equal(settings.writes.length, 2)
    await step(ctx, root, DEEPSEEK)
    assert.equal(settings.writes.length, 2)
  })

  it('does not change limits for non-root child turns', async () => {
    apply(ctx)
    const child = mockAgent('child', 1)
    await step(ctx, child, QWEN)
    assert.deepEqual(settings.value, { maxDepth: 1, maxActiveSubagents: 8 })
    assert.equal(settings.writes.length, 0)
  })

  it('applies user overrides at runtime', async () => {
    apply(ctx, { modelLimits: { [QWEN]: { maxDepth: 2, maxActiveSubagents: 4 } } })
    await step(ctx, root, QWEN)
    assert.deepEqual(settings.value, { maxDepth: 2, maxActiveSubagents: 4 })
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

  it('exposes Model Concurrency Limit display metadata and locale exports', () => {
    const locale = JSON.parse(readFileSync(new URL('../locale/en.json', import.meta.url), 'utf8')) as {
      meta?: { title?: string; description?: string }
    }
    assert.equal(locale.meta?.title, 'Model Concurrency Limit')
    assert.match(locale.meta?.description ?? '', /recursion depth and parallelism/)
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      exports?: Record<string, string>
      files?: string[]
      description?: string
    }
    assert.equal(pkg.exports?.['./locale/*.json'], './locale/*.json')
    assert.ok(pkg.files?.includes('locale/*.json'))
    assert.match(pkg.description ?? '', /^Model Concurrency Limit/)
  })
})
