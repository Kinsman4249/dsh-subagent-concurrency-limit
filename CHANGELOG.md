# Changelog

All notable changes to this project are documented in this file.

The format follows [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Model-aware sync of DSH's existing `subagent.maxActiveSubagents` setting:
  DeepSeek V4.1 models default to 3, Qwen4 models default to 5, unknown models
  default to 3.
- `config.modelLimits` and `config.defaultMaxActiveSubagents` user overrides
  merged over the cookbook defaults.
- Root `agent/pre-step` and default-model sync with duplicate-write suppression.
- Tests covering defaults, overrides, validation, root/child behavior, and
  settings-write failure handling.

### Changed

- Forked from blauerberg/dsh-subagent-concurrency-limit at `0e5519d`
  (upstream package 0.1.1); replaced the process-wide concurrency gate with the
  existing-setting sync so subagents, Agent Team teammates, and other children
  share DSH's native limit.
- Package renamed to `@Kinsman4249/dsh-subagent-concurrency-limit`; package
  metadata, LICENSE copyright, README, AGENTS.md, icon, and template
  scaffolding normalized for the fork.

### Removed

- Upstream `ConcurrencyGate`, its jobs integration, and their tests.

## [0.2.0] - pending release

Fork package version 0.2.0; release tag pending.
