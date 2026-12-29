window.__ModuleLoader__.load({
  id: '@Kinsman4249/dsh-subagent-concurrency-limit',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useState } = React

    const NS = 'subagent-concurrency-limit'
    const TITLE = 'Model Concurrency Limit'
    const TESTED_DEFAULTS = {
      'DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp': { maxDepth: 1, maxActiveSubagents: 3 },
      'DeepSeek-V4.1-Flash-1214-oQ2h-177GB-Abliterated-MLX': { maxDepth: 1, maxActiveSubagents: 3 },
      'Qwen4-35B-A3B-MLX-Serve-8bit': { maxDepth: 1, maxActiveSubagents: 5 },
      'Qwen4-35B-A3B-Uncensored-v2-MLX-8bit': { maxDepth: 1, maxActiveSubagents: 5 },
      'Qwen4-35B-A3B-oQ8e-mtp': { maxDepth: 1, maxActiveSubagents: 5 },
      'Qwen4-35B-A3B-Unbound-MLX-8bit': { maxDepth: 1, maxActiveSubagents: 5 },
    }
    const SCHEMA_DEFAULTS = { maxDepth: 1, maxActiveSubagents: 3 }

    const colors = {
      text: 'var(--dsw-alias-label-primary, inherit)',
      secondary: 'var(--dsw-alias-label-secondary, #555)',
      tertiary: 'var(--dsw-alias-label-tertiary, #777)',
      border: 'var(--dsw-alias-border-l1, #d0d0d0)',
      error: 'var(--dsw-alias-label-error, #b42318)',
      success: 'var(--dsw-alias-label-success, #1a7f37)',
      accent: 'var(--dsw-alias-state-business-primary, #247bbf)',
      bg: 'var(--dsw-alias-bg-layer-1, transparent)',
    }

    function unwrap(value) {
      if (value !== null && typeof value === 'object' && typeof value.get === 'function') return value.get()
      return value
    }

    function integer(value, fallback) {
      return Number.isSafeInteger(value) ? value : fallback
    }

    function readConfig(snapshot) {
      const raw = unwrap(snapshot.value) || {}
      const modelLimitsRaw = unwrap(raw.modelLimits) || {}
      const modelLimits = {}
      for (const [model, limit] of Object.entries(modelLimitsRaw)) {
        if (limit !== null && typeof limit === 'object') {
          const record = {}
          const depth = unwrap(limit.maxDepth)
          const parallel = unwrap(limit.maxActiveSubagents)
          if (depth !== undefined) record.maxDepth = depth
          if (parallel !== undefined) record.maxActiveSubagents = parallel
          modelLimits[model] = record
        }
      }
      return {
        defaultMaxDepth: integer(unwrap(raw.defaultMaxDepth), SCHEMA_DEFAULTS.maxDepth),
        defaultMaxActiveSubagents: integer(unwrap(raw.defaultMaxActiveSubagents), SCHEMA_DEFAULTS.maxActiveSubagents),
        modelLimits,
      }
    }

    function baseLimit(config, model) {
      if (Object.hasOwn(TESTED_DEFAULTS, model)) return { ...TESTED_DEFAULTS[model] }
      return { maxDepth: config.defaultMaxDepth, maxActiveSubagents: config.defaultMaxActiveSubagents }
    }

    function effectiveLimit(config, model) {
      const base = baseLimit(config, model)
      const override = config.modelLimits[model] || {}
      return {
        maxDepth: integer(override.maxDepth, base.maxDepth),
        maxActiveSubagents: integer(override.maxActiveSubagents, base.maxActiveSubagents),
      }
    }

    function parseField(text, label, minimum) {
      const trimmed = String(text).trim()
      if (!/^-?\d+$/.test(trimmed)) return { error: `${label} must be a whole number` }
      const value = Number(trimmed)
      if (!Number.isSafeInteger(value) || value < minimum) return { error: `${label} must be an integer >= ${minimum}` }
      return { value }
    }

    function inputStyle(disabled) {
      return {
        width: 88,
        boxSizing: 'border-box',
        padding: '5px 8px',
        font: 'inherit',
        fontSize: 13,
        color: colors.text,
        background: colors.bg,
        border: `1px solid ${colors.border}`,
        borderRadius: 'var(--dsw-radius-md, 6px)',
        opacity: disabled ? 0.55 : 1,
      }
    }

    function buttonStyle(kind, disabled) {
      const base = {
        appearance: 'none',
        font: 'inherit',
        fontSize: 12,
        lineHeight: 1.5,
        padding: '5px 10px',
        borderRadius: 'var(--dsw-radius-md, 6px)',
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        whiteSpace: 'nowrap',
      }
      if (kind === 'primary') {
        return { ...base, border: '1px solid transparent', background: colors.accent, color: '#fff' }
      }
      return { ...base, border: `1px solid ${colors.border}`, background: colors.bg, color: colors.text }
    }

    function createPage(ctx, scope) {
      function Page() {
        const [snapshot, setSnapshot] = useState(() => scope.getSnapshot())
        const [catalog, setCatalog] = useState({ status: 'idle', groups: [], failures: 0 })
        const [defaultDraft, setDefaultDraft] = useState({ maxDepth: undefined, maxActiveSubagents: undefined })
        const [rowDrafts, setRowDrafts] = useState({})
        const [extraRows, setExtraRows] = useState([])
        const [newModel, setNewModel] = useState('')
        const [saving, setSaving] = useState(false)
        const [failed, setFailed] = useState(null)

        useEffect(() => {
          setSnapshot(scope.getSnapshot())
          return scope.subscribe(() => setSnapshot(scope.getSnapshot()))
        }, [])

        async function loadCatalog() {
          setCatalog((previous) => ({ ...previous, status: 'loading' }))
          try {
            const response = await ctx.remote.models.catalog()
            if (response.ok) {
              setCatalog({
                status: 'ready',
                groups: response.value.groups || [],
                failures: (response.value.failures || []).length,
              })
            } else {
              setCatalog((previous) => ({ ...previous, status: 'error' }))
            }
          } catch (_error) {
            setCatalog((previous) => ({ ...previous, status: 'error' }))
          }
        }

        useEffect(() => {
          void loadCatalog()
        }, [])

        const ready = snapshot.status === 'ready'
        const writable = ready && snapshot.writable
        const config = readConfig(snapshot)
        const disabled = !writable || saving

        const rows = useMemo(() => {
          const byModel = new Map()
          const add = (model, provider, source) => {
            if (!model) return
            if (!byModel.has(model)) byModel.set(model, { model, providers: [], source })
            const row = byModel.get(model)
            if (provider && !row.providers.includes(provider)) row.providers.push(provider)
            if (source === 'loaded') row.source = 'loaded'
          }
          for (const group of catalog.groups) {
            for (const model of group.models || []) add(model.id, group.name || group.id, 'loaded')
          }
          for (const model of Object.keys(config.modelLimits))
            add(model, 'Configured, not currently listed', 'configured')
          for (const model of Object.keys(TESTED_DEFAULTS))
            add(model, 'Cookbook default, not currently listed', 'tested')
          for (const model of extraRows) add(model, 'Added manually', 'manual')
          return Array.from(byModel.values())
        }, [catalog.groups, snapshot.value, extraRows])

        const modelIds = rows.map((row) => row.model)
        const catalogModelIds = catalog.groups.flatMap((group) => (group.models || []).map((model) => model.id))

        function displayDefault(key) {
          if (defaultDraft[key] !== undefined) return defaultDraft[key]
          return String(config[key === 'maxDepth' ? 'defaultMaxDepth' : 'defaultMaxActiveSubagents'])
        }

        function displayRow(row) {
          const model = row.model
          const draft = rowDrafts[model] || {}
          const current = effectiveLimit(config, model)
          const base = baseLimit(config, model)
          const hasOverride = Object.hasOwn(config.modelLimits, model)
          const removed = draft.remove === true
          return {
            maxDepth:
              draft.maxDepth !== undefined ? draft.maxDepth : String(removed ? base.maxDepth : current.maxDepth),
            maxActiveSubagents:
              draft.maxActiveSubagents !== undefined
                ? draft.maxActiveSubagents
                : String(removed ? base.maxActiveSubagents : current.maxActiveSubagents),
            hasOverride,
            removed,
          }
        }

        function setDefaultField(key, text) {
          setFailed(null)
          setDefaultDraft((previous) => ({ ...previous, [key]: text }))
        }

        function setRowField(model, key, text) {
          setFailed(null)
          setRowDrafts((previous) => ({
            ...previous,
            [model]: { ...(previous[model] || {}), remove: false, [key]: text },
          }))
        }

        function resetDefaultField(key) {
          setFailed(null)
          const schemaValue = SCHEMA_DEFAULTS[key]
          const current = key === 'maxDepth' ? config.defaultMaxDepth : config.defaultMaxActiveSubagents
          if (current === schemaValue) {
            setDefaultDraft((previous) => ({ ...previous, [key]: undefined }))
          } else {
            setDefaultDraft((previous) => ({ ...previous, [key]: String(schemaValue) }))
          }
        }

        function resetRow(model) {
          setFailed(null)
          const hasOverride = Object.hasOwn(config.modelLimits, model)
          if (hasOverride) {
            setRowDrafts((previous) => ({ ...previous, [model]: { remove: true } }))
          } else {
            setRowDrafts((previous) => {
              const next = { ...previous }
              delete next[model]
              return next
            })
          }
        }

        function discard() {
          setDefaultDraft({ maxDepth: undefined, maxActiveSubagents: undefined })
          setRowDrafts({})
          setFailed(null)
        }

        function addModel() {
          const model = newModel.trim()
          if (!model) return
          if (!rows.some((row) => row.model === model)) setExtraRows((previous) => [...previous, model])
          setNewModel('')
        }

        const changes = []
        const problems = []
        const defaultChanges = {}

        for (const [key, min, label] of [
          ['maxDepth', 0, 'Default recursion depth'],
          ['maxActiveSubagents', 1, 'Default parallelism limit'],
        ]) {
          if (defaultDraft[key] === undefined) continue
          const parsed = parseField(defaultDraft[key], label, min)
          if (parsed.error) {
            problems.push(parsed.error)
            continue
          }
          const current = key === 'maxDepth' ? config.defaultMaxDepth : config.defaultMaxActiveSubagents
          if (parsed.value !== current) {
            defaultChanges[key] = parsed.value
            changes.push(key)
          }
        }

        const nextModelLimits = {}
        for (const [model, value] of Object.entries(config.modelLimits)) {
          nextModelLimits[model] = { ...value }
        }
        let modelLimitsChanged = false

        for (const row of rows) {
          const draft = rowDrafts[row.model]
          if (!draft) continue
          if (draft.remove) {
            if (Object.hasOwn(nextModelLimits, row.model)) {
              delete nextModelLimits[row.model]
              modelLimitsChanged = true
            }
            continue
          }
          const base = baseLimit(config, row.model)
          const current = effectiveLimit(config, row.model)
          const hasOverride = Object.hasOwn(config.modelLimits, row.model)
          let pair = null
          if (draft.maxDepth !== undefined) {
            const parsed = parseField(draft.maxDepth, `Recursion depth for ${row.model}`, 0)
            if (parsed.error) problems.push(parsed.error)
            else pair = { ...(pair || { maxActiveSubagents: current.maxActiveSubagents }), maxDepth: parsed.value }
          }
          if (draft.maxActiveSubagents !== undefined) {
            const parsed = parseField(draft.maxActiveSubagents, `Parallelism limit for ${row.model}`, 1)
            if (parsed.error) problems.push(parsed.error)
            else pair = { ...(pair || { maxDepth: current.maxDepth }), maxActiveSubagents: parsed.value }
          }
          if (pair === null) continue
          if (hasOverride) {
            if (JSON.stringify(pair) !== JSON.stringify(current)) {
              nextModelLimits[row.model] = pair
              modelLimitsChanged = true
            }
          } else if (pair.maxDepth !== base.maxDepth || pair.maxActiveSubagents !== base.maxActiveSubagents) {
            nextModelLimits[row.model] = pair
            modelLimitsChanged = true
          }
        }

        if (modelLimitsChanged) changes.push('modelLimits')
        const dirty = changes.length > 0

        async function save() {
          if (!dirty || problems.length > 0 || disabled) return
          const ops = []
          if (defaultChanges.maxDepth !== undefined) {
            ops.push({ op: 'set', path: ['defaultMaxDepth'], value: defaultChanges.maxDepth })
          }
          if (defaultChanges.maxActiveSubagents !== undefined) {
            ops.push({ op: 'set', path: ['defaultMaxActiveSubagents'], value: defaultChanges.maxActiveSubagents })
          }
          if (modelLimitsChanged) ops.push({ op: 'set', path: ['modelLimits'], value: nextModelLimits })
          setSaving(true)
          setFailed(null)
          try {
            const landed = await scope.mutate(ops, snapshot.revision)
            if (landed) {
              setDefaultDraft({ maxDepth: undefined, maxActiveSubagents: undefined })
              setRowDrafts({})
            } else {
              setFailed('The Host did not accept the change. The current values are shown; review them and try again.')
            }
          } catch (error) {
            setFailed(`Could not save limits: ${error?.message ? error.message : String(error)}`)
          } finally {
            setSaving(false)
          }
        }

        const catalogSummary =
          catalog.status === 'loading'
            ? 'Loading loaded models...'
            : catalog.status === 'ready'
              ? `${catalogModelIds.length} loaded model(s) from ${catalog.groups.length} provider(s)${catalog.failures ? ` (${catalog.failures} provider catalog request(s) failed)` : ''}`
              : catalog.status === 'error'
                ? 'Could not load the model catalog. Configured models and cookbook defaults remain editable.'
                : 'Waiting for the model catalog.'

        if (snapshot.status === 'loading') {
          return h(
            'div',
            { style: { padding: '20px 0', color: colors.secondary, fontSize: 13 } },
            'Loading Model Concurrency Limit settings...',
          )
        }
        if (snapshot.status === 'unavailable') {
          return h(
            'div',
            { style: { padding: '20px 0', color: colors.secondary, fontSize: 13 } },
            'This Host does not serve the Model Concurrency Limit configuration.',
          )
        }

        return h(
          'div',
          {
            style: {
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
              maxWidth: 860,
              color: colors.text,
              fontSize: 13,
              lineHeight: 1.5,
            },
          },
          h(
            'div',
            null,
            h('h2', { style: { margin: 0, fontSize: 18, fontWeight: 600 } }, TITLE),
            h(
              'p',
              { style: { margin: '6px 0 0', color: colors.secondary } },
              "These values drive Plugins -> Subagent. When a root session selects a model, this plugin writes DeepSeek Harness's existing subagent recursion depth and parallelism limit for that model. Agent Team teammates and all subagent children share the same native pool.",
            ),
          ),
          !writable &&
            h(
              'div',
              { style: { color: colors.secondary, fontSize: 12 } },
              ready ? 'The Host settings document is read-only right now.' : 'Waiting for the Host configuration form.',
            ),
          h(
            'section',
            {
              style: { border: `1px solid ${colors.border}`, borderRadius: 'var(--dsw-radius-lg, 10px)', padding: 16 },
            },
            h('h3', { style: { margin: '0 0 4px', fontSize: 14, fontWeight: 600 } }, 'Defaults for unlisted models'),
            h(
              'p',
              { style: { margin: '0 0 12px', color: colors.secondary, fontSize: 12 } },
              'Used when a model is not in the per-model table. Cookbook-tested DeepSeek V4.1 and Qwen4 models keep their tested values unless you override them below.',
            ),
            h(
              'div',
              { style: { display: 'flex', flexWrap: 'wrap', gap: 16 } },
              [
                { key: 'maxDepth', label: 'Default recursion depth', min: 0 },
                { key: 'maxActiveSubagents', label: 'Default parallelism limit', min: 1 },
              ].map((field) =>
                h(
                  'label',
                  {
                    key: field.key,
                    style: { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, color: colors.secondary },
                  },
                  h('span', null, field.label),
                  h(
                    'div',
                    { style: { display: 'flex', gap: 6, alignItems: 'center' } },
                    h('input', {
                      type: 'number',
                      min: field.min,
                      step: 1,
                      value: displayDefault(field.key),
                      disabled,
                      'aria-label': field.label,
                      onChange: (event) => setDefaultField(field.key, event.target.value),
                      style: inputStyle(disabled),
                    }),
                    h(
                      'button',
                      {
                        type: 'button',
                        disabled: disabled,
                        onClick: () => resetDefaultField(field.key),
                        style: buttonStyle('secondary', disabled),
                      },
                      'Reset to default',
                    ),
                  ),
                ),
              ),
            ),
          ),
          h(
            'section',
            {
              style: { border: `1px solid ${colors.border}`, borderRadius: 'var(--dsw-radius-lg, 10px)', padding: 16 },
            },
            h(
              'div',
              {
                style: {
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  alignItems: 'flex-start',
                  marginBottom: 10,
                },
              },
              h(
                'div',
                null,
                h('h3', { style: { margin: '0 0 4px', fontSize: 14, fontWeight: 600 } }, 'Per-model limits'),
                h('p', { style: { margin: 0, color: colors.secondary, fontSize: 12 } }, catalogSummary),
              ),
              h(
                'button',
                {
                  type: 'button',
                  disabled: saving || catalog.status === 'loading',
                  onClick: () => void loadCatalog(),
                  style: buttonStyle('secondary', saving || catalog.status === 'loading'),
                },
                catalog.status === 'loading' ? 'Refreshing...' : 'Refresh models',
              ),
            ),
            h(
              'div',
              { style: { display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' } },
              h('input', {
                type: 'text',
                value: newModel,
                list: 'model-concurrency-limit-model-options',
                placeholder: 'Add a model id not currently listed',
                'aria-label': 'Add a model id',
                onChange: (event) => setNewModel(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') addModel()
                },
                style: { ...inputStyle(disabled), width: 320, maxWidth: '100%' },
              }),
              h(
                'datalist',
                { id: 'model-concurrency-limit-model-options' },
                catalogModelIds.map((id) => h('option', { key: id, value: id })),
              ),
              h(
                'button',
                {
                  type: 'button',
                  disabled: disabled || !newModel.trim(),
                  onClick: addModel,
                  style: buttonStyle('secondary', disabled || !newModel.trim()),
                },
                'Add model',
              ),
            ),
            h(
              'div',
              { style: { overflowX: 'auto' } },
              h(
                'table',
                { style: { width: '100%', borderCollapse: 'collapse', fontSize: 12 } },
                h(
                  'thead',
                  null,
                  h(
                    'tr',
                    { style: { textAlign: 'left', color: colors.tertiary } },
                    h('th', { style: { padding: '6px 8px 6px 0', fontWeight: 500 } }, 'Model'),
                    h('th', { style: { padding: '6px 8px', fontWeight: 500 } }, 'Recursion depth'),
                    h('th', { style: { padding: '6px 8px', fontWeight: 500 } }, 'Parallelism limit'),
                    h('th', { style: { padding: '6px 0 6px 8px', fontWeight: 500 } }, ''),
                  ),
                ),
                h(
                  'tbody',
                  null,
                  rows.map((row) => {
                    const shown = displayRow(row)
                    return h(
                      'tr',
                      { key: row.model, style: { borderTop: `1px solid ${colors.border}` } },
                      h(
                        'td',
                        { style: { padding: '9px 8px 9px 0', verticalAlign: 'top', overflowWrap: 'anywhere' } },
                        h('div', { style: { fontWeight: 500, color: colors.text } }, row.model),
                        h(
                          'div',
                          { style: { color: colors.tertiary, fontSize: 11, marginTop: 2 } },
                          row.providers.join(', '),
                        ),
                        row.source === 'loaded' &&
                          h(
                            'div',
                            { style: { color: colors.success, fontSize: 11, marginTop: 2 } },
                            'Loaded in the current catalog',
                          ),
                        (shown.hasOverride || shown.removed) &&
                          h(
                            'div',
                            { style: { color: colors.accent, fontSize: 11, marginTop: 2 } },
                            shown.removed ? 'Override will be removed on save' : 'User override',
                          ),
                      ),
                      h(
                        'td',
                        { style: { padding: '9px 8px', verticalAlign: 'top' } },
                        h('input', {
                          type: 'number',
                          min: 0,
                          step: 1,
                          value: shown.maxDepth,
                          disabled,
                          'aria-label': `Recursion depth for ${row.model}`,
                          onChange: (event) => setRowField(row.model, 'maxDepth', event.target.value),
                          style: inputStyle(disabled),
                        }),
                      ),
                      h(
                        'td',
                        { style: { padding: '9px 8px', verticalAlign: 'top' } },
                        h('input', {
                          type: 'number',
                          min: 1,
                          step: 1,
                          value: shown.maxActiveSubagents,
                          disabled,
                          'aria-label': `Parallelism limit for ${row.model}`,
                          onChange: (event) => setRowField(row.model, 'maxActiveSubagents', event.target.value),
                          style: inputStyle(disabled),
                        }),
                      ),
                      h(
                        'td',
                        { style: { padding: '9px 0 9px 8px', verticalAlign: 'top' } },
                        h(
                          'button',
                          {
                            type: 'button',
                            disabled: disabled || (!shown.hasOverride && !rowDrafts[row.model]),
                            onClick: () => resetRow(row.model),
                            style: buttonStyle('secondary', disabled || (!shown.hasOverride && !rowDrafts[row.model])),
                          },
                          'Reset',
                        ),
                      ),
                    )
                  }),
                  rows.length === 0 &&
                    h(
                      'tr',
                      null,
                      h(
                        'td',
                        { colSpan: 4, style: { padding: '12px 0', color: colors.secondary } },
                        'No models loaded or configured yet.',
                      ),
                    ),
                ),
              ),
            ),
            h(
              'p',
              { style: { margin: '10px 0 0', color: colors.tertiary, fontSize: 11 } },
              'Cookbook defaults: DeepSeek V4.1 depth 1 / parallelism 3; Qwen4 depth 1 / parallelism 5; other models use the defaults above. Resetting a row removes its explicit override so it falls back to these values.',
            ),
          ),
          problems.length > 0 &&
            h('div', { role: 'status', style: { color: colors.error, fontSize: 12 } }, problems[0]),
          failed && h('div', { role: 'status', style: { color: colors.error, fontSize: 12 } }, failed),
          h(
            'div',
            { style: { display: 'flex', gap: 8, alignItems: 'center' } },
            h(
              'button',
              {
                type: 'button',
                disabled: disabled || !dirty || problems.length > 0,
                onClick: () => void save(),
                style: buttonStyle('primary', disabled || !dirty || problems.length > 0),
              },
              saving ? 'Saving...' : 'Save',
            ),
            h(
              'button',
              {
                type: 'button',
                disabled: disabled || !dirty,
                onClick: discard,
                style: buttonStyle('secondary', disabled || !dirty),
              },
              'Discard',
            ),
            h(
              'span',
              { style: { color: colors.tertiary, fontSize: 11 } },
              saving ? 'Writing to the Host...' : dirty ? 'Unsaved changes' : 'No unsaved changes',
            ),
          ),
        )
      }
      return Page
    }

    return {
      inject: ['slots', 'remote', 'remote:models', 'configForms'],
      apply(ctx) {
        const scope = ctx.configForms.get(NS)
        const Page = createPage(ctx, scope)
        ctx.effect(
          () =>
            ctx.configForms.whileServed([NS], () =>
              ctx.slots.inject('settings.section', () =>
                ctx.slots.register(
                  {
                    name: 'settings.section',
                    id: 'model-concurrency-limit',
                    order: 35,
                    label: () => TITLE,
                  },
                  Page,
                ),
              ),
            ),
          'model-concurrency-limit: settings page',
        )
      },
    }
  },
})
