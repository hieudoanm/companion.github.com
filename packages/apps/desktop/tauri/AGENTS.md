# AGENTS.md — packages/apps/desktop/tauri

GitHub Companion desktop apps: Next.js 16 + React 19 + Tailwind CSS 4 + daisyUI
5 static export, packaged with Tauri 2. Migrated from the former
`packages/landing/src/app/apps` routes.

## Commands

```bash
pnpm install
pnpm dev          # Next.js dev server on :3200 (Tauri devUrl)
pnpm build        # static export -> out/
pnpm lint
pnpm typecheck
pnpm test         # Vitest
pnpm test:coverage  # Vitest with 80% coverage thresholds
pnpm e2e:screenshots  # regenerate mocked UI screenshots from out/
pnpm tauri:dev    # desktop shell
pnpm tauri:build  # desktop bundles
./scripts/generate-icons.sh   # regenerate src-tauri/icons from assets/branding/svg/app-icon.svg
./scripts/package-dmg.sh      # normalized macOS DMG + SHA-256 release artifact
./scripts/install-local.sh    # build/install GitHub Companion (Tauri).app locally
```

Rust shell checks: `cd src-tauri && cargo test --lib`,
`cargo llvm-cov --lib --summary-only --fail-under-lines 80 --fail-under-functions 80 --fail-under-regions 80`
(80%+ on the testable shell; the blocking desktop event-loop entry point is
excluded from cfg(test) coverage builds), `cargo check`, and
`cargo clippy --all-targets -- -D warnings`. `tauri =2.13.1` and
`tauri-build =2.8.1` are pinned exactly, following the other desktop Tauri
packages. Desktop targets only — no `gen/apple` or `gen/android`.

## Structure

- `src/app/` — App Router root plus `/apps/dashboard`, `/apps/wrapped`, and
  `/apps/following` routes.
- `src/components/` — app shell, token gate, dashboard, following, and Wrapped
  UI.
- `src/lib/` — GitHub REST/GraphQL browser client and Wrapped statistics.
- `src/data/` — generated following data and category metadata.
- `scripts/get-following.py` — regenerates `src/data/following.{json,csv}`.
- `src-tauri/` — Tauri 2 shell; dev URL is `localhost:3200`, frontend dist is
  `../out`.

## Conventions

- Keep `output: 'export'` in `next.config.ts`; no server features or API routes.
- Use `@/*` path aliases, arrow-function components, and daisyUI classes.
- Themes are `githubcompanion-light`/`githubcompanion-dark` using storage key
  `githubcompanion-theme`.
- GitHub API calls remain client-side and local-first. Never send tokens to any
  service other than `api.github.com` and never commit real tokens.
- The packaged app is intentionally named `GitHub Companion (Tauri).app` so it
  can coexist with the canonical native Rune `GitHub Companion.app`.
- `following-categories.json` is hand-maintained; `get-following.py` reads it
  but never overwrites it.

## Validation

`pnpm lint` + `pnpm typecheck` + `pnpm test:coverage` + `pnpm build` must pass;
the build must produce `out/`. For shell changes, also run `cargo fmt --check`
and `cargo clippy --all-targets -- -D warnings` in `src-tauri`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may
all differ from your training data. Read the relevant guide in
`node_modules/next/dist/docs/` (resolved from this file's directory; in
monorepos the `next` package may not be visible from the repo root) before
writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at
`node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a
diff only re-creates the uncommitted change; committing it with your work keeps
the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during
`next dev` or `next build` are part of the `experimental.agentUpgrade` workflow.
Follow these reminders' instructions while respecting user instructions
declining upgrades.

<!-- END:nextjs-agent-upgrade -->
