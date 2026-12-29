# Subagent model limits

Subagent model limits is a [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
bundle that keeps DSH's existing `subagent.maxActiveSubagents` setting aligned
with the tested concurrency limit for the model selected in the root session.
It does not add a second gate or a new concurrency pool: it writes the existing
setting through the Host settings service, so subagent tools, Agent Team
teammates, and other children share one limit.

Package name: `@Kinsman4249/dsh-subagent-concurrency-limit` (upstream package
`dsh-subagent-concurrency-limit`).

## Changes in this fork

- Forked from [blauerberg/dsh-subagent-concurrency-limit](https://github.com/blauerberg/dsh-subagent-concurrency-limit)
  and pinned at commit `0e5519d` (upstream package version 0.1.1).
- Repurposed the upstream process-wide concurrency gate into a model-aware
  sync of DSH's existing `subagent.maxActiveSubagents` setting. The upstream
  `ConcurrencyGate` and its tests were removed.
- Cookbook-tested defaults are built into the plugin: DeepSeek V4.1 models get
  3 concurrent agents; Qwen4 models get 5; unknown models fall back to 3.
- `config.modelLimits` and `config.defaultMaxActiveSubagents` let the user
  override any model limit without editing plugin code.
- Package renamed to `@Kinsman4249/dsh-subagent-concurrency-limit`, package
  author and URLs set to Kinsman4249, LICENSE copyright set to Ethan Antonio
  (Kinsman4249), English-only README, icon added, template scaffolding added,
  AGENTS.md added with the malware-review directive, and tests rewritten for
  the model-aware behavior.
- DSH compatibility narrowed to `^0.4.0-rc.1`; peer/dev dependencies updated
  to the DSH 0.4.0-rc.1 packages.

## Upstream

Upstream source: [blauerberg/dsh-subagent-concurrency-limit](https://github.com/blauerberg/dsh-subagent-concurrency-limit).
This repo is a direct GitHub fork; upstream attribution is kept in this
README, the git history, and UPSTREAM.md.

## Pinning for cybersecurity

This repo pins upstream fork [blauerberg/dsh-subagent-concurrency-limit](https://github.com/blauerberg/dsh-subagent-concurrency-limit)
at commit `0e5519d` (package version 0.1.1) for cybersecurity reasons. The
automated tooling chain checks downloaded upstream code to prevent upstream
attacks, and the local repo keeps the reviewed upstream version fixed. Local
changes on top of the pinned upstream are the normalization plus the
model-aware setting sync; the upstream concurrency gate behavior is replaced.

## DSH compatibility

The table below lists only versions personally tested on the fork changes:

| DSH version | Release/branch to use | Verification notes |
|---|---|---|
| 0.4.0-rc.1 (desktop profile) | `main` | Pending live install test after the fork build. `pnpm run check` passes lint, typecheck, 8 tests, and build. |

## Install

Use the profile you run DSH with; replace `<profile>` and paths as needed.

### Direct from GitHub

- DSH UI: Plugins -> Add plugin -> Git repository, paste
  `https://github.com/Kinsman4249/dsh-subagent-concurrency-limit.git`.
- CLI: `dsh plugin --profile <profile> add github:Kinsman4249/dsh-subagent-concurrency-limit`.

### From a local clone

```bash
git clone https://github.com/Kinsman4249/dsh-subagent-concurrency-limit.git <path-to-repo>
dsh plugin --profile <profile> add <path-to-repo>
```

Or use `plugin_manager install_bundle` with the absolute repo path. Restart
the Host after installing so the plugin row loads.

## Configuration

The bundle inserts the row `subagent-concurrency-limit` with empty config.
Defaults live in the plugin code. Override them by adding a row with the same
id to the profile patch (`$DSH_HOME/profiles/<profile>/cordis.patch.yml`):

```yaml
- id: subagent-concurrency-limit
  name: '@Kinsman4249/dsh-subagent-concurrency-limit'
  config:
    defaultMaxActiveSubagents: 3
    modelLimits:
      DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp: 3
      Qwen4-35B-A3B-oQ8e-mtp: 5
```

| Setting | Default | Meaning |
|---|---|---|
| `defaultMaxActiveSubagents` | `3` | Limit for models not named in `modelLimits` |
| `modelLimits` | cookbook map | Model id -> positive integer; merged over the defaults |

The built-in defaults are:

| Model id | Limit |
|---|---:|
| `DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp` | 3 |
| `DeepSeek-V4.1-Flash-1214-oQ2h-177GB-Abliterated-MLX` | 3 |
| `Qwen4-35B-A3B-MLX-Serve-8bit` | 5 |
| `Qwen4-35B-A3B-Uncensored-v2-MLX-8bit` | 5 |
| `Qwen4-35B-A3B-oQ8e-mtp` | 5 |
| `Qwen4-35B-A3B-Unbound-MLX-8bit` | 5 |

Invalid values (zero, negative, non-integers, empty model keys) fail at plugin
load. A user override in `modelLimits` replaces only that model's default; the
other defaults remain.

## Behavior

- On load, the plugin reads `agentDefaultModel.currentSelection()` and syncs
  `subagent.maxActiveSubagents` when needed.
- Before each root `agent/pre-step`, it reads the captured
  `modelSelection.model` and syncs the same setting. Child/subagent steps do
  not change the global limit.
- It reads the current effective value from `ctx.settings.describe()` and
  writes only when the desired limit differs, so repeated steps do not rewrite
  the profile.
- If a settings write fails, the plugin logs a warning and lets the step
  continue; the previous limit stays in effect.
- `subagent.maxActiveSubagents` is the shared per-tree pool for every child,
  including spawn/fork subagents, Agent Team teammates, and external children.
  The root agent is excluded from the count. Agent Teams therefore inherit the
  same limit with no separate team hook.
- The plugin writes the existing Host setting; it does not replace DSH's
  admission logic, alter `maxDepth`, or change Agent Team `maxTasks`.

### Limitations

- The limit is global per DSH profile/tree, not a separate counter per model.
  The root session's selected model sets it; if two root sessions use different
  models at the same time, the latest root step wins.
- A child that explicitly selects another model does not change the global
  limit; its turn still counts against the root model's limit.
- Manual edits to `subagent.maxActiveSubagents` on the Plugins -> Subagent page
  are overwritten on the next root step. Use `config.modelLimits` to override
  the tested limits instead.
- Requires DSH 0.4.0-rc.1 or later and an active Host `settings` service.

## Development

```bash
pnpm install
pnpm run check
```

`check` runs Biome lint, TypeScript typecheck, the tests, and the build.

## License

MIT. See [LICENSE](LICENSE).
