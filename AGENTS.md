# AGENTS.md — companion.github.com

Guidance for AI agents working in this repository.

GitHub Companion: browser extensions and local-first desktop apps that improve
github.com — open GitHub links in a new tab when clicked from other sites
(github.com itself navigates normally), and on repo pages add an
owner-repositories link plus a live CI status badge next to the Public/Private
badge.

## Structure

- `packages/extensions/browsers` — `@github-companion/browser` workspace:
  `typescript/` holds the dual MV2/MV3 webpack extension and `swift/` holds the
  Safari wrapper. See its `AGENTS.md`.
- `packages/apps/desktop/tauri` — `@github-companion/desktop-tauri`, Next.js
  static export + Tauri desktop shell for
  dashboard/pulls/issues/actions/artifacts/releases, Wrapped, and following
  apps. See its `AGENTS.md`.
- `packages/apps/desktop/rune` — native Rust/Rune desktop implementation of the
  same dashboard/pulls/issues/actions/artifacts/releases, Wrapped, and following
  surfaces; standalone crate with its own lockfile. See its `AGENTS.md`.
- `packages/landing` — `@github-companion/landing`, Next.js static export under
  `basePath: /companion.github.com`, deployed to GitHub Pages. See its
  `AGENTS.md`.
- `scripts/` — `install.sh` (release artifacts) + `install-local.sh` (local
  build).
- `assets/` — branding SVG sources; `svg-to-png.sh` regenerates PNGs,
  `sync-assets.sh` copies into consumers.
- `docs/` — product/technical docs.
- `crates/github-core` — GitHub API client (REST + GraphQL), models, doc
  template generators (licenses/gitignore via api.github.com, CoC embedded),
  languages-bar SVG renderer (colors embedded from github-linguist).
- `crates/github-cron` — zero-dependency POSIX cron library matching GitHub
  Actions `on.schedule` conventions (parse, English description, next runs in
  UTC). Shared by the CLI and the Rune desktop app.
- `crates/github-cli` — `github` binary: `dashboard` TUI (ratatui), `repos`,
  `pulls`, `merge`, `cron`, `docs`, `languages`. Token from
  `GITHUB_TOKEN`/`GH_TOKEN` or `gh auth token`.
- `.github/workflows/` — browser extension, CLI, landing, and desktop checks
  plus release automation.

## Commands

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @github-companion/browser package   # dist + zip/xpi/crx artifacts
cargo build --workspace && cargo clippy --workspace --all-targets -- -D warnings
cargo run -p github-cli -- dashboard             # TUI
pnpm --filter @github-companion/desktop-tauri test:coverage
cd packages/apps/desktop/rune && cargo test      # native Rune app
```

## Conventions

- Runtime code stays dependency-free — content scripts use only Web Extension
  APIs; no remote code, analytics, or telemetry.
- pnpm workspace + Turborepo; commit messages are Conventional Commits
  (commitlint enforced).
- Release assets are named `github-companion-v{2,3}.{zip,xpi,crx}`,
  `cli-github-<target-triple>[.exe]`, `github-companion-<target-triple>.dmg`
  (Rune, macOS only), `github-companion-<target-triple>.exe` (Rune, Windows),
  and `github-companion-tauri-macos-arm64.dmg` (Tauri) — CI and
  `scripts/install.sh` depend on that naming.
- Content scripts match `<all_urls>`; keep them cheap and silent — debug logging
  is stripped in production builds.
- The desktop flavors coexist on macOS: the Rune app is `GitHub Companion.app`
  and the Tauri app is `GitHub Companion (Tauri).app`. Keep those bundle names
  distinct.

## Validation

`pnpm typecheck` + `pnpm lint` + `pnpm test` + `pnpm build` green;
`cargo fmt --check` + `cargo clippy --workspace --all-targets -- -D warnings`
clean; `web-ext lint` clean on
`packages/extensions/browsers/typescript/dist/v2`;
`make -C packages/extensions/browsers package` produces all artifacts. The Tauri
desktop app additionally requires
`pnpm --filter @github-companion/desktop-tauri test:coverage` (80% thresholds)
and, in its `src-tauri` directory,
`cargo llvm-cov --lib --summary-only --fail-under-lines 80 --fail-under-functions 80 --fail-under-regions 80`
(entry point excluded; testable shell at 80%+). The Rune app additionally
requires `cargo fmt -- --check`, `cargo clippy --all-targets -- -D warnings`,
and `cargo test` from `packages/apps/desktop/rune`.
