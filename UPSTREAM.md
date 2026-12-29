# Upstream

Upstream repository: [blauerberg/dsh-subagent-concurrency-limit](https://github.com/blauerberg/dsh-subagent-concurrency-limit)

Pinned upstream commit: `0e5519d`

Pinned upstream package version: `0.1.1`

Local package: `@Kinsman4249/dsh-subagent-concurrency-limit` 0.2.2

The fork replaces the upstream process-wide concurrency gate with a sync of
DSH's existing `subagent.maxDepth` and `subagent.maxActiveSubagents` settings
based on the root session's selected model. Cookbook-tested defaults are built
in and can be overridden through the **Model Concurrency Limit** Settings page
or plugin config. The fork also exports `locale/en.json` display metadata so
the Plugins page shows **Model Concurrency Limit** instead of the package name,
and its live desktop Config schema/Settings slot are active after
`plugin_manager set_bundle` recomposition.

Upstream attribution is kept in README.md, this file, and the git history.
