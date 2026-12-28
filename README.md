<div align="center">
  <img src="assets/branding/png/logo.png" width="96" alt="GitHub Companion logo" />
  <h1>GitHub Companion</h1>
  <p>
    Browser extensions and local-first desktop apps that make
    <a href="https://github.com">github.com</a> nicer to use.
  </p>
  <p>
    <a href="https://github.com/hieudoanm/companion.github.com/actions/workflows/ci-browsers-extensions.yaml?query=branch%3Amaster"><img src="https://github.com/hieudoanm/companion.github.com/actions/workflows/ci-browsers-extensions.yaml/badge.svg?branch=master" alt="CI" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" /></a>
  </p>
  <img src="assets/demo/gif/desktop.gif" width="900" alt="Animated tour of the GitHub Companion desktop dashboard, pull requests, issues, actions, and artifacts" />
</div>

## Features

- **New tab links** (`packages/extensions/browsers`) — click any github.com link
  on another site and it opens in a new tab instead of navigating away; on
  github.com itself links navigate normally. Modifier clicks
  (Ctrl/Cmd/Shift/Alt) keep native behaviour; links that already target `_blank`
  are untouched. A floating in-page widget provides quick actions and the
  persisted enable/disable toggle on `github.com`, `github.io`, and
  `githubusercontent.com` tabs — there is no toolbar popup. Ships as MV3
  (Chrome/Edge/Firefox ≥ 109) and MV2 (Firefox legacy).
- **Desktop apps** (`packages/apps/desktop/tauri`, `packages/apps/desktop/rune`)
  — local-first repository dashboard, pull/issue/action/artifact/release views,
  GitHub Wrapped, and a following directory, available as a Next.js/Tauri shell
  and as a native Rust/Rune app.

## Screenshots

| Browser extension                                                                                                         | Desktop dashboard                                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| ![Terminal install and browser extension behavior](assets/demo/png/terminal.png)                                          | ![Repository dashboard with CI status](packages/apps/desktop/tauri/screenshots/01-dashboard-repositories.png)                |
| **Pull requests**                                                                                                         | **Issues**                                                                                                                   |
| ![Pull request list with squash-and-merge actions](packages/apps/desktop/tauri/screenshots/02-dashboard-pulls.png)        | ![Issue list with complete and not-planned actions](packages/apps/desktop/tauri/screenshots/03-dashboard-issues.png)         |
| **Actions**                                                                                                               | **Artifacts**                                                                                                                |
| ![Workflow runs with runner and status details](packages/apps/desktop/tauri/screenshots/04-dashboard-actions.png)         | ![Workflow artifacts with retention and delete controls](packages/apps/desktop/tauri/screenshots/05-dashboard-artifacts.png) |
| **Releases**                                                                                                              | **GitHub Wrapped**                                                                                                           |
| ![Release list with asset details and delete controls](packages/apps/desktop/tauri/screenshots/06-dashboard-releases.png) | ![GitHub Wrapped annual contribution summary](packages/apps/desktop/tauri/screenshots/07-wrapped.png)                        |

More desktop screens:
[Wrapped story](packages/apps/desktop/tauri/screenshots/08-wrapped-story.png)
and [Following](packages/apps/desktop/tauri/screenshots/09-following.png).

## Repository layout

```text
companion.github.com/
├── packages/
│   ├── extensions/
│   │   └── browsers/   # @github-companion/browser workspace
│   │       ├── typescript/  # webpack extension (MV2 + MV3)
│   │       └── swift/       # Safari wrapper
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
├── assets/             # branding, demo media + svg-to-png/sync-assets scripts
└── docs/               # product & technical docs
```

## Getting started

```bash
pnpm install
pnpm --filter @github-companion/browser build     # extension → typescript/dist/v2 + dist/v3
pnpm --filter @github-companion/browser package   # + download/github-companion-v*.{zip,xpi,crx}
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
pulls/issues/actions/artifacts/releases, GitHub Wrapped, following directory)
and `packages/apps/desktop/rune` (the same surfaces as a native Rust/Rune app).
Run the Tauri app with `pnpm --filter @github-companion/desktop-tauri dev` or in
its desktop shell with
`pnpm --filter @github-companion/desktop-tauri tauri:dev`; run the native app
with `cd packages/apps/desktop/rune && cargo run`. The installed apps coexist as
`GitHub Companion.app` (Rune) and `GitHub Companion (Tauri).app`.

## Validation

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

Per-package conventions live in each package's `AGENTS.md`.

## License

[MIT](LICENSE)
