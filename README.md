# GitHub Companion

[![CI](https://github.com/hieudoanm/companion.github.com/actions/workflows/ci-browsers-extensions.yaml/badge.svg?branch=master)](https://github.com/hieudoanm/companion.github.com/actions/workflows/ci-browsers-extensions.yaml?query=branch%3Amaster) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Browser extensions and local-first desktop apps that make
[github.com](https://github.com) nicer to use.

## Features

- **New tab links** (`packages/extensions/browsers`) — click any github.com link
  on another site and it opens in a new tab instead of navigating away; on
  github.com itself links navigate normally. Modifier
  clicks (Ctrl/Cmd/Shift/Alt) keep native behaviour; links that already target
  `_blank` are untouched. Ships as MV3 (Chrome/Edge/Firefox ≥ 109) and MV2
  (Firefox legacy).
- **Desktop apps** (`packages/apps/desktop/tauri`,
  `packages/apps/desktop/rune`) — local-first repository dashboard,
  pull/action views, GitHub Wrapped, and a following directory, available as a
  Next.js/Tauri shell and as a native Rust/Rune app.

## Repository layout

```text
companion.github.com/
├── packages/
│   ├── extensions/
│   │   └── browsers/   # @github-companion/browser — the extension (MV2 + MV3)
│   ├── apps/
│   │   └── desktop/
│   │       ├── tauri/  # @github-companion/desktop-tauri — Next.js + Tauri apps
│   │       └── rune/   # github-companion — native Rust/Rune desktop app
│   └── landing/        # @github-companion/landing — Next.js static site (Pages)
├── crates/
│   ├── github-core/     # GitHub API client, models and generators
│   ├── github-cron/     # POSIX cron per GitHub Actions conventions (no deps)
│   └── github-cli/      # `github` binary — dashboard TUI and repo generators
├── scripts/            # install.sh / install-local.sh for the extension
├── assets/             # branding SVGs + svg-to-png/sync-assets scripts
└── docs/               # product & technical docs
```

## Getting started

```bash
pnpm install
pnpm --filter @github-companion/browser build     # extension → dist/v2 + dist/v3
pnpm --filter @github-companion/browser package   # + download/*.zip + *.xpi + *.crx
```

Install from a release instead:

```bash
./scripts/install.sh --chrome     # MV3 zip for Chrome/Edge
./scripts/install.sh --firefox    # MV3 xpi for Firefox ≥ 109
./scripts/install.sh --legacy     # MV2 zip for older browsers
./scripts/install.sh --desktop-rune  # native macOS Rust/Rune app
./scripts/install.sh --desktop-tauri # macOS Tauri app
./scripts/install-local.sh --all          # build browser extensions from this checkout
./scripts/install-local.sh --desktop-rune  # build/install the Rust/Rune app locally
./scripts/install-local.sh --desktop-tauri # build/install the Tauri app locally
```

Site: <https://hieudoanm.github.io/companion.github.com/> — product page +
`/downloads/` for the extension artifacts.

Desktop apps live in `packages/apps/desktop/tauri` (repository dashboard,
pulls/issues/actions, GitHub Wrapped, following directory) and
`packages/apps/desktop/rune` (the same surfaces as a native Rust/Rune app).
Run the Tauri app with `pnpm --filter @github-companion/desktop-tauri dev` or
in its desktop shell with `pnpm --filter @github-companion/desktop-tauri
tauri:dev`; run the native app with `cd packages/apps/desktop/rune && cargo
run`. The installed apps coexist as `GitHub Companion.app` (Rune) and
`GitHub Companion (Tauri).app`.

## Validation

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Per-package conventions live in each package's `AGENTS.md`.

## License

[MIT](LICENSE)
