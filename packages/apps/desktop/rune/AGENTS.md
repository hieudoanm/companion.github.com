# packages/apps/desktop/rune — GitHub Companion

Native Rust/Rune desktop implementation of the GitHub Companion dashboards. No
webview: repositories, pull requests, issues, Actions, artifacts, releases, the
cron explainer, Wrapped, and the categorized following directory are rendered by
Rune + rune-kit.

## Commands

```sh
cargo run                         # app; GITHUB_TOKEN/GH_TOKEN skips token entry
cargo test                        # model/data/state/view tests
cargo clippy --all-targets -- -D warnings
cargo fmt -- --check
./scripts/package-app.sh [target]  # release .app + per-arch DMG + SHA-256 sidecar
                               # (target: aarch64-apple-darwin or x86_64-apple-darwin)
./scripts/install-local.sh        # package, install, and launch locally
```

## Structure

- `src/main.rs` — thin `AppSpec` entry.
- `src/state.rs` — screen/view state, text-edit models, request generations,
  token reset.
- `src/github.rs` — synchronous GitHub REST/GraphQL client (`ureq`) and query
  documents.
- `src/api.rs` — background task orchestration and stale-response protection.
- `src/models.rs` — response parsing and Wrapped statistics.
- `src/data.rs` + `src/data/following.json` — embedded categorized following
  directory.
- `src/theme.rs` — GitHub palette and semantic colors.
- `src/view.rs` + `src/views/` — connect screen, console shell, overview,
  repository dashboard, pull requests, issues, Actions, artifacts, releases,
  cron, Wrapped, and following.
- `tests/` — headless tests only; no inline `#[cfg(test)]` modules.
- `e2e/` — `e2e/capture.py` launches the release binary per scenario and writes
  numbered screenshots under `e2e/screenshots/{light,dark}/`. Theme is forced
  with `RUNE_THEME=light|dark`; tabs deep-link via `GITHUB_COMPANION_VIEW`;
  `GITHUB_TOKEN`/`GH_TOKEN` (or `gh auth token`) unlocks the main shell.

## Conventions

- Standalone crate: excluded from the root Cargo workspace, own committed
  `Cargo.lock`; Rune/rune-kit are pinned to the same git revision and must be
  updated together.
- Cron functionality comes from the zero-dependency `crates/github-cron` path
  dependency (shared with `github-cli`); never reimplement cron parsing locally
  and never add dependencies to that crate.
- Networking must stay off the UI thread. Push results through
  `AppHandle::update_if` and always check both `session_id` and the per-resource
  request id before mutating state.
- GitHub API calls go directly to `api.github.com`. Never commit real tokens;
  the entered token is kept in memory and is not persisted.
- Keep parsing/statistics pure and headlessly testable in `models.rs`.
- macOS packaging follows the sibling `open.*` Rune apps: render the canonical
  SVG icon, write a plist, adhoc codesign, install under `/Applications`.

## Validation

`cargo fmt -- --check`, `cargo clippy --all-targets -- -D warnings`, and
`cargo test` must pass from this directory.

Theme: `State.theme` (`ThemeMode` System/Light/Dark, `RUNE_THEME` env override)
cycles from the header button; `view_fn` resolves it against `cx.system_dark()`.
