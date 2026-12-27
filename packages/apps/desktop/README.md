# packages/apps/desktop — GitHub Companion desktop apps

Two desktop implementations of the GitHub Companion dashboards (repositories,
pull requests, issues, Actions, artifacts, releases, Wrapped, categorized
following directory):

- `tauri/` (`@github-companion/desktop-tauri`) — Next.js 16 + React 19 +
  Tailwind CSS 4 + daisyUI 5 static export packaged with Tauri 2
  (`github-companion-desktop`).
- `rune/` (`github-companion-rune`) — native Rust/Rune implementation, no
  webview; synchronous GitHub REST/GraphQL client (`ureq`) with
  `GITHUB_TOKEN`/`GH_TOKEN` auth.

See each subdirectory's `AGENTS.md` for details.

## Commands

Tauri (`tauri/`):

```bash
pnpm install && pnpm dev        # Next.js dev on :3200 (Tauri devUrl)
pnpm build                      # static export -> out/
pnpm tauri:dev                  # desktop shell
pnpm tauri:build                # bundle
```

Rune (`rune/`):

```bash
cargo run                       # app; GITHUB_TOKEN/GH_TOKEN skips token entry
cargo test
./scripts/package-app.sh        # release .app in target/dist
./scripts/package-dmg.sh        # release DMG + SHA-256 sidecar
./scripts/install-local.sh      # package, install, and launch locally
```

## Conventions

- The Rune crate is standalone — excluded from the root workspace, own committed
  `Cargo.lock`; Rune/rune-kit pinned to the same git revision and updated
  together.
- Networking must stay off the UI thread; stale responses are dropped via
  session ids.
- `e2e/capture.py` in `rune/` writes numbered screenshots under
  `e2e/screenshots/{light,dark}/` (`RUNE_THEME` forces theme,
  `GITHUB_COMPANION_VIEW` deep-links tabs).
