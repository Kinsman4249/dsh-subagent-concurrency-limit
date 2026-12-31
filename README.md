# Model Concurrency Limit

**Model Concurrency Limit** is a [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
bundle that keeps DSH's existing `subagent.maxDepth` and
`subagent.maxActiveSubagents` settings aligned with the tested recursion depth
and parallelism limit for the model selected in the root session. It does not
add a second gate or a new concurrency pool: it writes the existing settings
through the Host settings service, so subagent tools, Agent Team teammates, and
other children share one native pool.

Package name: `@Kinsman4249/dsh-subagent-concurrency-limit` (upstream package
`dsh-subagent-concurrency-limit`).

Display title: **Model Concurrency Limit**. The exported `locale/en.json`
provides `meta.title` and `meta.description`, so DSH's Plugins list, plugin
detail page, Settings inventory, and `@` plugin references show **Model
Concurrency Limit** instead of the technical package name. The GitHub repo
description, topics, and this README title match.

## Settings UI

The page is exposed as **Settings -> Model Concurrency Limit** and is also
reachable from the plugin's Settings entry on the Plugins page. It uses the
plugin's config form, so the same values can also be edited in the profile
patch. Live desktop activation is verified: after a `plugin_manager set_bundle`
recomposition, the Host reports the plugin Config schema as `schema` and the
client `settings.section` slot lists the active occupant
`model-concurrency-limit` (order 35).

The page:

- shows defaults for models not listed in the per-model table;
- loads the current provider/model catalog dynamically and lists loaded models;
- pre-populates the cookbook-tested defaults for known DeepSeek V4.1 and Qwen4
  models, and lets you add any model id manually;
- edits recursion depth and parallelism limit per model, with Save, Discard,
  and per-row Reset to default;
- writes `defaultMaxDepth`, `defaultMaxActiveSubagents`, and `modelLimits`
  through the Host configuration form. Reset removes an explicit override so
  the model falls back to its tested/default value.

The page explains that these values drive **Plugins -> Subagent**: DSH's
existing recursion-depth and parallelism limits for the root model. Agent Team
teammates and all subagent children share the same pool.

## Changes in this fork

- Forked from [blauerberg/dsh-subagent-concurrency-limit](https://github.com/blauerberg/dsh-subagent-concurrency-limit)
  and pinned at commit `0e5519d` (upstream package version 0.1.1).
- Repurposed the upstream process-wide concurrency gate into a model-aware
  sync of DSH's existing `subagent.maxDepth` and `subagent.maxActiveSubagents`
  settings. The upstream `ConcurrencyGate` and its tests were removed.
- Cookbook-tested defaults are built into the plugin: DeepSeek V4.1 models get
  depth 1 / parallelism 3; Qwen4 models get depth 1 / parallelism 5; unknown
  models fall back to the plugin's default depth/parallelism (1 / 3).
- Volatile `Config` schema plus a browser Settings page for per-model limits.
  Overrides can also be set in the profile patch with `config.modelLimits`,
  `config.defaultMaxDepth`, and `config.defaultMaxActiveSubagents`.
- Locale display metadata (`locale/en.json`, exported `./locale/*.json`) sets
  the visible plugin title to **Model Concurrency Limit**; the technical
  package/repo name stays `@Kinsman4249/dsh-subagent-concurrency-limit`.
- Package renamed to `@Kinsman4249/dsh-subagent-concurrency-limit`, package
  author and URLs set to Kinsman4249, LICENSE copyright set to Ethan Antonio
  (Kinsman4249), English-only README, icon added, template scaffolding added,
  AGENTS.md added with the malware-review directive, and tests rewritten for
  the model-aware behavior.
- Declares `web` and `desktop` profile support in the harness-bootstrapping
  manifest. The browser Settings page and Host sync are profile-agnostic.

## Upstream

Upstream source: [blauerberg/dsh-subagent-concurrency-limit](https://github.com/blauerberg/dsh-subagent-concurrency-limit).
This repo is a direct GitHub fork; upstream attribution is kept in this
README, the git history, and UPSTREAM.md.

## Pinning for cybersecurity

This repo pins upstream fork [blauerberg/dsh-subagent-concurrency-limit](https://github.com/blauerberg/dsh-subagent-concurrency-limit)
at pinned commit `0e5519d` (upstream package version 0.1.1) for cybersecurity reasons. The
automated tooling chain checks downloaded upstream code to prevent upstream
attacks, and the local repo keeps the reviewed upstream version fixed. Local
changes on top of the pinned upstream are the normalization plus the
model-aware setting sync and Settings UI; the upstream concurrency gate
behavior is replaced.

## DSH compatibility

| DSH version | Profile | Release/branch to use | Verification notes |
|---|---|---|---|
| 0.4.0-rc.2 | desktop | `main` | `pnpm run check` passes Biome lint, typecheck, 10 tests, and build. Live desktop activation after recomposition: Host Config schema status `schema`; client `settings.section` occupant `model-concurrency-limit` active; profile patch shows `maxDepth: 1` / `maxActiveSubagents: 3`. Screenshot and interactive model-switch check not exercised. |
| 0.4.0-rc.1 | desktop | `main` | Fork `pnpm run check` passes Biome lint, typecheck, 10 tests, and build. Live desktop install and activation verified after `plugin_manager set_bundle` recomposition: Host Config schema status `schema`; client `settings.section` occupant `model-concurrency-limit` active; no restart required. Screenshot and interactive model-switch check pending macOS unlock. |
| 0.4.0-rc.1 | web | `main` | Declared supported (web client bundle, platform `web`, manifest profiles `["web", "desktop"]`). Live Linux web install/test pending because this machine has no local `web` profile. |

## Install

Use the profile you run DSH with; replace `<profile>` and paths as needed. The
same bundle installs into `desktop` and `web`.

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
the Host after installing so the Host row and browser Settings page load.

## Configuration

The bundle inserts the row `subagent-concurrency-limit`. Overrides can be set
from **Settings -> Model Concurrency Limit** or by adding a row with the same
id to the profile patch (`$DSH_HOME/profiles/<profile>/cordis.patch.yml`):

```yaml
- id: subagent-concurrency-limit
  name: '@Kinsman4249/dsh-subagent-concurrency-limit'
  config:
    defaultMaxDepth: 1
    defaultMaxActiveSubagents: 3
    modelLimits:
      DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp:
        maxDepth: 1
        maxActiveSubagents: 3
      Qwen4-35B-A3B-oQ8e-mtp:
        maxDepth: 1
        maxActiveSubagents: 5
```

| Setting | Default | Meaning |
|---|---|---|
| `defaultMaxDepth` | `1` | Recursion-depth fallback for models not named in `modelLimits` |
| `defaultMaxActiveSubagents` | `3` | Parallelism fallback for models not named in `modelLimits` |
| `modelLimits` | cookbook map | Model id -> `{ maxDepth, maxActiveSubagents }`; merged over the defaults |

The built-in defaults are:

| Model id | `maxDepth` | `maxActiveSubagents` |
|---|---:|---:|
| `DeepSeek-V4.1-Flash-1214-oQ2h-ngram-mtp` | 1 | 3 |
| `DeepSeek-V4.1-Flash-1214-oQ2h-177GB-Abliterated-MLX` | 1 | 3 |
| `Qwen4-35B-A3B-MLX-Serve-8bit` | 1 | 5 |
| `Qwen4-35B-A3B-Uncensored-v2-MLX-8bit` | 1 | 5 |
| `Qwen4-35B-A3B-oQ8e-mtp` | 1 | 5 |
| `Qwen4-35B-A3B-Unbound-MLX-8bit` | 1 | 5 |

Invalid values (negative depth, zero parallelism, non-integers, empty model
keys, malformed limit objects) fail at plugin load. A user override in
`modelLimits` replaces only that model's defaults; the other defaults remain.
Partial override objects are accepted on the Host and merge over the model's
existing defaults.

## Behavior

- On load, the plugin reads `agentDefaultModel.currentSelection()` and syncs
  `subagent.maxDepth` and `subagent.maxActiveSubagents` when needed.
- Before each root `agent/pre-step`, it reads the captured
  `modelSelection.model` and syncs both settings. Child/subagent steps do not
  change the global limits.
- It reads the current effective values from `ctx.settings.describe()` and
  writes only the fields whose desired values differ, so repeated steps do not
  rewrite the profile.
- If a settings write fails, the plugin logs a warning and lets the step
  continue; the previous limits stay in effect.
- `subagent.maxActiveSubagents` is the shared per-tree pool for every child,
  including spawn/fork subagents, Agent Team teammates, and external children.
  The root agent is excluded from the count. Agent Teams therefore inherit the
  same limit with no separate team hook. `subagent.maxDepth` is the existing
  recursion-depth setting in the same namespace.

### Limitations

- The limits are global per DSH profile/tree, not a separate counter per model.
  The root session's selected model sets them; if two root sessions use
  different models at the same time, the latest root step wins.
- A child that explicitly selects another model does not change the global
  limits; its turn still counts against the root model's limits.
- Manual edits to `subagent.maxDepth` or `subagent.maxActiveSubagents` on the
  Plugins -> Subagent page are overwritten on the next root step. Use
  **Settings -> Model Concurrency Limit** or `config.modelLimits` to override
  the tested limits instead.
- Requires DSH 0.4.0-rc.1 or later and an active Host `settings` service.

## Development

```bash
pnpm install
pnpm run check
node --check client.js
```

`check` runs Biome lint, TypeScript typecheck, the tests, and the build. The
locale display metadata test checks the exported title and package resource
declarations.

## License

MIT. See [LICENSE](LICENSE).
