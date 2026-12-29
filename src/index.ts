/** @module dsh-subagent-concurrency-limit */

import type { Context, Volatile } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { delegationDepthOf } from '@deepseek-ai/dsh-subagent'
import type {} from '@deepseek-ai/dsh-agent-default-model'
import type {} from '@deepseek-ai/dsh-settings'
import z from '@deepseek-ai/schemastery'

export const name = 'subagent-concurrency-limit'
export const inject = ['settings']

export interface ModelLimit {
  /** Maximum delegation recursion depth for this model. */
  maxDepth: number
  /** Maximum concurrent subagents in one tree for this model. */
  maxActiveSubagents: number
}

/** Cookbook-tested defaults per model. */
export const DEFAULT_MODEL_LIMITS: Readonly<Record<string, ModelLimit>> = {
  'DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp': { maxDepth: 1, maxActiveSubagents: 3 },
  'DeepSeek-V4.1-Flash-1214-oQ2h-177GB-Abliterated-MLX': { maxDepth: 1, maxActiveSubagents: 3 },
  'Qwen4-35B-A3B-MLX-Serve-8bit': { maxDepth: 1, maxActiveSubagents: 5 },
  'Qwen4-35B-A3B-Uncensored-v2-MLX-8bit': { maxDepth: 1, maxActiveSubagents: 5 },
  'Qwen4-35B-A3B-oQ8e-mtp': { maxDepth: 1, maxActiveSubagents: 5 },
  'Qwen4-35B-A3B-Unbound-MLX-8bit': { maxDepth: 1, maxActiveSubagents: 5 },
}

export const DEFAULT_MAX_DEPTH = 1
export const DEFAULT_MAX_ACTIVE_SUBAGENTS = 3

const SETTINGS_NAMESPACE = 'subagent'

/** Parsed config shape. At runtime DSH may wrap the fields in Volatile references. */
export interface Config {
  /** Recursion depth fallback for models not named in modelLimits. */
  defaultMaxDepth?: number
  /** Parallelism fallback for models not named in modelLimits. */
  defaultMaxActiveSubagents?: number
  /** Per-model overrides merged over the cookbook defaults. */
  modelLimits?: Record<string, Partial<ModelLimit>>
}
export type ConfigInput = Config

const ModelLimitSchema = z.object({
  maxDepth: z.number().step(1).min(0).default(DEFAULT_MAX_DEPTH),
  maxActiveSubagents: z.number().step(1).min(1).default(DEFAULT_MAX_ACTIVE_SUBAGENTS),
})

export const Config = z.object({
  defaultMaxDepth: z.number().step(1).min(0).default(DEFAULT_MAX_DEPTH).volatile(),
  defaultMaxActiveSubagents: z.number().step(1).min(1).default(DEFAULT_MAX_ACTIVE_SUBAGENTS).volatile(),
  modelLimits: z.dict(ModelLimitSchema).default({}).volatile(),
}) as unknown as z<Config>

export interface ResolvedConfig {
  readonly defaultLimit: ModelLimit
  readonly modelLimits: Readonly<Record<string, ModelLimit>>
}

function integerAtLeast(value: unknown, label: string, minimum: number): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < minimum) {
    throw new TypeError(`${label} must be an integer >= ${minimum}`)
  }
  return value
}

function unwrap<T>(value: T | Volatile<T>): T {
  if (value !== null && typeof value === 'object' && typeof (value as Volatile<T>).get === 'function') {
    return (value as Volatile<T>).get() as T
  }
  return value as T
}

export function resolveConfig(config: Config | ConfigInput = {}): ResolvedConfig {
  const defaultMaxDepth = unwrap(config.defaultMaxDepth as number | Volatile<number>)
  const defaultMaxActiveSubagents = unwrap(config.defaultMaxActiveSubagents as number | Volatile<number>)
  const defaultLimit: ModelLimit = {
    maxDepth: integerAtLeast(defaultMaxDepth ?? DEFAULT_MAX_DEPTH, 'defaultMaxDepth', 0),
    maxActiveSubagents: integerAtLeast(
      defaultMaxActiveSubagents ?? DEFAULT_MAX_ACTIVE_SUBAGENTS,
      'defaultMaxActiveSubagents',
      1,
    ),
  }
  const overrides =
    unwrap(config.modelLimits as Record<string, Partial<ModelLimit>> | Volatile<Record<string, Partial<ModelLimit>>>) ??
    {}
  if (overrides === null || typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw new TypeError('modelLimits must be an object mapping model ids to limit objects')
  }
  const modelLimits: Record<string, ModelLimit> = {}
  for (const [model, base] of Object.entries(DEFAULT_MODEL_LIMITS)) {
    modelLimits[model] = { ...base }
  }
  for (const [model, value] of Object.entries(overrides)) {
    if (model.length === 0) throw new TypeError('modelLimits keys must be non-empty model ids')
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError(`modelLimits.${model} must be an object`)
    }
    const existing = modelLimits[model] ?? defaultLimit
    modelLimits[model] = {
      maxDepth: integerAtLeast(value.maxDepth ?? existing.maxDepth, `modelLimits.${model}.maxDepth`, 0),
      maxActiveSubagents: integerAtLeast(
        value.maxActiveSubagents ?? existing.maxActiveSubagents,
        `modelLimits.${model}.maxActiveSubagents`,
        1,
      ),
    }
  }
  return { defaultLimit, modelLimits }
}

export function limitForModel(config: ResolvedConfig, model: string | undefined): ModelLimit {
  if (model === undefined || !Object.hasOwn(config.modelLimits, model)) return config.defaultLimit
  return config.modelLimits[model] ?? config.defaultLimit
}

interface CurrentLimits {
  maxDepth?: unknown
  maxActiveSubagents?: unknown
}

function currentLimits(settings: Context['settings']): CurrentLimits {
  const descriptor = settings.describe().find((row) => row.ns === SETTINGS_NAMESPACE)
  const value = descriptor?.value
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  const record = value as Record<string, unknown>
  return { maxDepth: record.maxDepth, maxActiveSubagents: record.maxActiveSubagents }
}

async function syncLimits(ctx: Context, config: ResolvedConfig, model: string | undefined): Promise<void> {
  const settings = ctx.get('settings')
  if (settings === undefined) return
  const desired = limitForModel(config, model)
  const current = currentLimits(settings)
  const ops: Array<{ op: 'set'; path: string[]; value: number }> = []
  if (current.maxDepth !== desired.maxDepth) ops.push({ op: 'set', path: ['maxDepth'], value: desired.maxDepth })
  if (current.maxActiveSubagents !== desired.maxActiveSubagents) {
    ops.push({ op: 'set', path: ['maxActiveSubagents'], value: desired.maxActiveSubagents })
  }
  if (ops.length > 0) await settings.mutate(SETTINGS_NAMESPACE, ops)
}

/**
 * Sync DSH's existing subagent.maxDepth and subagent.maxActiveSubagents settings
 * to the tested limits for the root agent's selected model. Agent Team
 * teammates share the same subagent pool, so no separate team hook is needed.
 */
export function apply(ctx: Context, config: Config | ConfigInput = {}): void {
  const resolved = resolveConfig(config)
  const logger = ctx.logger('subagent-concurrency-limit')
  let chain: Promise<void> = Promise.resolve()

  const sync = (model: string | undefined): Promise<void> => {
    chain = chain
      .then(() => syncLimits(ctx, resolved, model))
      .catch((error: unknown) => {
        logger.warn(
          'failed to sync subagent limits for model %s: %s',
          model ?? '(unknown)',
          error instanceof Error ? error.message : String(error),
        )
      })
    return chain
  }

  const initial = ctx.get('agentDefaultModel')?.currentSelection()
  if (initial !== undefined) void sync(initial.model)

  ctx.on('agent/pre-step', async (info, next) => {
    if (delegationDepthOf(info.agent as Agent) === 0) {
      const model = info.modelSelection?.model
      await sync(model)
    }
    return next()
  })
}
