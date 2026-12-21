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
pnpm tauri:dev    # desktop shell
pnpm tauri:build  # desktop bundles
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
- `following-categories.json` is hand-maintained; `get-following.py` reads it
  but never overwrites it.

## Validation

`pnpm lint` + `pnpm typecheck` + `pnpm test:coverage` + `pnpm build` must pass;
the build must produce `out/`. For shell changes, also run `cargo fmt --check`
and `cargo clippy --all-targets -- -D warnings` in `src-tauri`.
