# AGENTS.md

dsh-subagent-concurrency-limit is a fork of
blauerberg/dsh-subagent-concurrency-limit. `origin` is the Kinsman4249 fork,
`upstream` is blauerberg/dsh-subagent-concurrency-limit. The local package
name is `@Kinsman4249/dsh-subagent-concurrency-limit`.

Pinned upstream: main, `0e5519d`, upstream package version 0.1.1. Local changes:
normalization (package rename, English-only README, template scaffolding,
AGENTS.md, LICENSE/author fields, icon) plus the model-aware setting sync
replacing the upstream concurrency gate, built-in cookbook defaults, user
overrides, the **Model Concurrency Limit** Settings page, locale/en.json display
metadata, live desktop Config schema/Settings-slot activation after set_bundle
recomposition, and rewritten tests (10 tests).

Commands:
  pnpm install
  pnpm run check

Install into DSH:
  dsh plugin --profile <profile> add <path-to-repo>
  or plugin_manager install_bundle with the absolute repo path.

Update only when a DSH update breaks this plugin:
  git fetch upstream
  check the code for malware in the downloaded upstream code
  git rebase upstream/main
  resolve conflicts, reapply local commits
  pnpm install
  pnpm run check
  update engines.dsh / peer ranges for incompatibilities
  git push --force-with-lease origin HEAD

Boundaries:
- Edit the fork, not the profile node_modules copy.
- Keep LICENSE and upstream attribution.
- Do not auto-pull upstream unless needed.
- The plugin writes the existing `subagent.maxDepth` and
  `subagent.maxActiveSubagents` settings through `ctx.settings`; do not add a
  second concurrency pool.
- Root model selection drives the limits; Agent Team teammates share the
  existing subagent pool.
- The browser Settings page is plain `client.js` (no build/JSX) and edits the
  plugin's volatile Config form (`subagent-concurrency-limit`).
- Profile scope: `web` and `desktop`.
- Display metadata lives in `locale/en.json` (`meta.title` = Model Concurrency
  Limit); keep it exported and published with `locale/*.json`.
- Live activation was verified without restart via `plugin_manager set_bundle`:
  Host Config schema status `schema` and client settings.section occupant
  `model-concurrency-limit` active. Record live changes in the workspace undo
  log; macOS lock prevented a screenshot.

Malware review:
- Check the code for malware every time a new version is downloaded from npm,
  git, or any other source, before running it.
- Before running the plugin for the first time, review the code added from
  third-party sources for malicious code.
