# AGENTS.md — companion.github.com

Guidance for AI agents working in this repository.

GitHub Companion: browser extensions that improve github.com — open GitHub
links in a new tab when clicked from other sites (github.com itself navigates
normally), and on repo pages add an owner-repositories link plus a live CI
status badge next to the Public/Private badge.

## Structure

- `packages/extensions/browsers` — `@github-companion/browser`, dual MV2/MV3
  webpack build. See its `AGENTS.md`.
- `packages/landing` — `@github-companion/landing`, Next.js static export under
  `basePath: /companion.github.com`, deployed to GitHub Pages. See its `AGENTS.md`.
- `scripts/` — `install.sh` (release artifacts) + `install-local.sh` (local build).
- `assets/` — branding SVG sources; `svg-to-png.sh` regenerates PNGs,
  `sync-assets.sh` copies into consumers.
- `docs/` — product/technical docs.
- `crates/github-core` — GitHub API client (REST + GraphQL), models, doc
  template generators (licenses/gitignore via api.github.com, CoC embedded),
  languages-bar SVG renderer (colors embedded from github-linguist).
- `crates/github-cli` — `github` binary: `dashboard` TUI (ratatui), `repos`,
  `pulls`, `merge`, `docs`, `languages`. Token from `GITHUB_TOKEN`/`GH_TOKEN`
  or `gh auth token`.
- `.github/workflows/ci.yaml` — extension quality + build + `latest` release +
  CLI build (4 platforms) + landing build/deploy.

## Commands

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @github-companion/browser package   # dist + zip/xpi/crx artifacts
cargo build --workspace && cargo clippy --workspace --all-targets -- -D warnings
cargo run -p github-cli -- dashboard             # TUI
```

## Conventions

- Runtime code stays dependency-free — content scripts and popup use only Web
  Extension APIs; no remote code, analytics, or telemetry.
- pnpm workspace + Turborepo; commit messages are Conventional Commits
  (commitlint enforced).
- Release assets are named `github-companion-v{2,3}.{zip,xpi,crx}` and
  `cli-github-<target-triple>[.exe]` — CI and `scripts/install.sh` depend on
  that naming.
- Content scripts match `<all_urls>`; keep them cheap and silent — debug
  logging is stripped in production builds.

## Validation

`pnpm typecheck` + `pnpm lint` + `pnpm test` + `pnpm build` green;
`cargo fmt --check` + `cargo clippy --workspace --all-targets -- -D warnings`
clean; `web-ext lint` clean on `dist/v2`; `make package` produces all artifacts.
