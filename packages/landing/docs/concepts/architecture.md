---
title: Architecture
order: 20
---

# Architecture

`github.com` is a pnpm workspace + Turborepo monorepo with a Rust Cargo
workspace alongside it. Everything is local-first: the extension and apps call
`api.github.com` directly, and there is no backend service.

## Repository layout

| Path                           | Contents                                                                      |
| ------------------------------ | ----------------------------------------------------------------------------- |
| `packages/extensions/browsers` | `@companion.github.com/browser` — TypeScript extension + Swift Safari wrapper |
| `packages/landing`             | `@companion.github.com/landing` — Next.js 16 static export → GitHub Pages     |
| `crates/github-core`           | GitHub API client (REST + GraphQL), models, doc templates                     |
| `crates/github-cli`            | `github` binary: dashboard TUI, repos, pulls, merge, docs, languages          |
| `scripts/`                     | `install.sh` / `install-local.sh` release and local installers                |
| `assets/`                      | Branding SVG sources                                                          |

## Extension pipeline

The extension is dependency-free TypeScript compiled per-variant by webpack in
`packages/extensions/browsers/typescript`:

- `typescript/src/content/index.ts` — click interceptor plus the repo-page and
  profile-list enhancers
- `typescript/src/features/open-in-new-tab/links.ts` — pure `isGitHubUrl` /
  `isGitHubWidgetUrl` / `githubUrlFromAnchor` classification, unit-tested
- `typescript/src/features/repo-tools/` — repo URL parsing and CI badge state
- `typescript/src/features/floating-widget/` — in-page enable/disable controls
  persisted in `storage.sync`, visible only on `github.com`, `github.io`, and
  `githubusercontent.com` hosts; there is no toolbar popup

Two artifacts come out of one build: `typescript/dist/v3` (MV3,
Chrome/Edge/Firefox ≥ 109) and `typescript/dist/v2` (MV2, legacy browsers). They
are packaged as `github-companion-v{2,3}.{zip,xpi,crx}` in
`packages/extensions/browsers/download`. The Swift wrapper in
`packages/extensions/browsers/swift` consumes only the generated MV3 artifact.

## CLI

`github-cli` is a thin clap layer over `github-core`:

- `dashboard` is a ratatui TUI that fans out REST calls for repos and open PRs,
  and squash-merges via the API
- `docs` renders LICENSE / .gitignore / CODE_OF_CONDUCT templates client-side
  from data fetched through the API
- `languages` renders the languages bar SVG with colors embedded from
  github-linguist

## Landing site and apps

`packages/landing` is a Next.js static export (`output: "export"`,
`basePath: "/companion.github.com"`). The apps under `src/app/apps/` are client
components that call `api.github.com` directly; the docs engine in
`src/lib/docs.ts` renders this `docs/` tree to static HTML at build time.

## Data flow

```text
browser/CLI ──► api.github.com (REST + GraphQL)
     ▲                │
     │         PAT from env / gh auth / localStorage
     └── rendered locally — no backend, no telemetry
```
