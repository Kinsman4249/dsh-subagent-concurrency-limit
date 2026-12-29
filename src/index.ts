/** @module dsh-subagent-concurrency-limit */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { delegationDepthOf } from '@deepseek-ai/dsh-subagent'
import type {} from '@deepseek-ai/dsh-agent-default-model'
import type {} from '@deepseek-ai/dsh-settings'

export const name = 'subagent-concurrency-limit'
export const inject = ['settings']

/** Cookbook-tested fallback when a model is not listed. */
export const DEFAULT_MAX_ACTIVE_SUBAGENTS = 3

/** Cookbook-tested per-model limits. User config.modelLimits overlays these. */
export const DEFAULT_MODEL_LIMITS: Readonly<Record<string, number>> = {
  'DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp': 3,
  'DeepSeek-V4.1-Flash-1214-oQ2h-177GB-Abliterated-MLX': 3,
  'Qwen4-35B-A3B-MLX-Serve-8bit': 5,
  'Qwen4-35B-A3B-Uncensored-v2-MLX-8bit': 5,
  'Qwen4-35B-A3B-oQ8e-mtp': 5,
  'Qwen4-35B-A3B-Unbound-MLX-8bit': 5,
}

const SETTINGS_NAMESPACE = 'subagent'
const SETTINGS_FIELD = 'maxActiveSubagents'

export interface Config {
  /** Limit for models not named in modelLimits; defaults to 3. */
  defaultMaxActiveSubagents?: number
  /** Per-model overrides merged over the cookbook defaults. */
  modelLimits?: Record<string, number>
}

export interface ResolvedConfig {
  readonly defaultLimit: number
  readonly modelLimits: Readonly<Record<string, number>>
}

function positiveSafeInteger(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new TypeError(`${label} must be a positive safe integer`)
  }
  return value
}

export function resolveConfig(config: Config = {}): ResolvedConfig {
  const defaultLimit = positiveSafeInteger(
    config.defaultMaxActiveSubagents ?? DEFAULT_MAX_ACTIVE_SUBAGENTS,
    'defaultMaxActiveSubagents',
  )
  const overrides = config.modelLimits ?? {}
  if (overrides === null || typeof overrides !== 'object' || Array.isArray(overrides)) {
    throw new TypeError('modelLimits must be an object mapping model ids to positive safe integers')
  }
  const modelLimits: Record<string, number> = { ...DEFAULT_MODEL_LIMITS }
  for (const [model, value] of Object.entries(overrides)) {
    if (model.length === 0) throw new TypeError('modelLimits keys must be non-empty model ids')
    modelLimits[model] = positiveSafeInteger(value, `modelLimits.${model}`)
  }
  return { defaultLimit, modelLimits }
}

export function limitForModel(config: ResolvedConfig, model: string | undefined): number {
  if (model === undefined || !Object.hasOwn(config.modelLimits, model)) return config.defaultLimit
  return config.modelLimits[model] ?? config.defaultLimit
}

function currentLimit(settings: Context['settings']): unknown {
  const descriptor = settings.describe().find((row) => row.ns === SETTINGS_NAMESPACE)
  const value = descriptor?.value
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  return (value as Record<string, unknown>)[SETTINGS_FIELD]
}

async function syncLimit(ctx: Context, config: ResolvedConfig, model: string | undefined): Promise<void> {
  const settings = ctx.get('settings')
  if (settings === undefined) return
  const desired = limitForModel(config, model)
  if (currentLimit(settings) === desired) return
  await settings.mutate(SETTINGS_NAMESPACE, [{ op: 'set', path: [SETTINGS_FIELD], value: desired }])
}

/**
 * Sync DSH's existing subagent.maxActiveSubagents setting to the tested limit
 * for the root agent's selected model. Agent Team teammates share the same
 * subagent pool, so no separate team hook is needed.
 */
export function apply(ctx: Context, config: Config = {}): void {
  const resolved = resolveConfig(config)
  const logger = ctx.logger('subagent-concurrency-limit')
  let chain: Promise<void> = Promise.resolve()

  const sync = (model: string | undefined): Promise<void> => {
    chain = chain
      .then(() => syncLimit(ctx, resolved, model))
      .catch((error: unknown) => {
        logger.warn(
          'failed to sync subagent.maxActiveSubagents for model %s: %s',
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
