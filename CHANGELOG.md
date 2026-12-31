# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.3.0] - 2026-12-31

### Changed

- Local package version now tracks release tags (0.2.4 for v0.2.4); release workflow validates and stamps npm plugin versions.

## [0.2.4] - 2026-12-29

### Changed

- Regression-tested on DSH 0.4.0-rc.2 macOS desktop on 2026-12-29 and added the rc.2 row to the README DSH compatibility table.

## [0.2.3] - 2026-12-29

### Changed

- package.json and UPSTREAM.md now record local package version 0.2.3; README, AGENTS, and the live activation docs remain current.

## [0.2.2] - 2026-12-29

### Changed

- README, AGENTS.md, and UPSTREAM.md updated to record verified live
  desktop activation after `plugin_manager set_bundle` recomposition (Host
  Config schema status `schema`; client settings.section occupant
  `model-concurrency-limit` active; no restart), package version 0.2.1, locale
  display metadata, and 10 tests.

## [0.2.1] - 2026-12-29

### Added

- exported locale display metadata (`locale/en.json`, `./locale/*.json`
  export, and published files) with `meta.title` "Model Concurrency Limit" and
  a matching description; a test asserts the title and package resource
  declarations.

### Changed

- README documents the display title and updates the test count to 10;
  GitHub repo description and topics already match Model Concurrency Limit.

## [0.2.0] - 2026-12-29

### Added

- **Model Concurrency Limit** Settings page (`settings.section` in the Settings
  menu and plugin page) with volatile `Config` schema: dynamic loaded-model
  catalog, cookbook-tested pre-populated defaults, per-model recursion depth
  and parallelism inputs, Add model, Save/Discard/Reset, validation, and errors.
- Model-aware sync of DSH's existing `subagent.maxDepth` and
  `subagent.maxActiveSubagents` settings: DeepSeek V4.1 models default to depth
  1 / parallelism 3; Qwen4 models to depth 1 / parallelism 5; unknown models to
  the plugin defaults (depth 1 / parallelism 3).
- `config.modelLimits` (model id -> `{ maxDepth, maxActiveSubagents }`),
  `config.defaultMaxDepth`, and `config.defaultMaxActiveSubagents` user
  overrides merged over the cookbook defaults.
- Root `agent/pre-step` and default-model sync with duplicate-write suppression
  for both fields.
- Web profile support declared: browser client bundle (`platform: web`), `web`
  and `desktop` profile scope in harness-bootstrapping.
- Tests covering defaults, overrides, validation, root/child behavior, both
  fields, schema parsing, and settings-write failure handling.

### Changed

- Forked from blauerberg/dsh-subagent-concurrency-limit at `0e5519d`
  (upstream package 0.1.1); replaced the process-wide concurrency gate with the
  existing-setting sync so subagents, Agent Team teammates, and other children
  share DSH's native limit.
- Package renamed to `@Kinsman4249/dsh-subagent-concurrency-limit`; package
  metadata, LICENSE copyright, README, AGENTS.md, icon, and template
  scaffolding normalized for the fork.
- Visible plugin/UI name is **Model Concurrency Limit**; README title,
  description, and GitHub metadata updated to match.

### Removed

- Upstream `ConcurrencyGate`, its jobs integration, and their tests.
