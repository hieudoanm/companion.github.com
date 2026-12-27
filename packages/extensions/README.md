# packages/extensions — GitHub Companion browser extension

`@github-companion/browser` — browser extension that makes github.com nicer to
use. TypeScript, webpack dual build, vitest. See `browsers/AGENTS.md` for
details.

## Features

- **Open GitHub links in a new tab** — intercepts clicks on github.com links
  from external sites; on github.com itself links navigate normally.
- **Repo page enhancer** — on `github.com/<owner>/<repo>` injects a repositories
  link + CI status badge next to the Public/Private badge.
- **Profile repositories list** — per-repo CI pill after each repo-name link on
  `?tab=repositories` (same API + `storage.local` cache; re-scans on Turbo
  navigations and DOM mutations).
- **Floating widget** — in-page Shadow DOM controls with quick actions, an
  enable/disable toggle persisted in `storage.sync`, status text, and usage
  notes. It appears only on `github.com`, `github.io`, and
  `githubusercontent.com` tabs (including subdomains); there is no toolbar
  popup.

## Layout

- `browsers/src/content/index.ts` — click interceptor, repo-page and
  profile-list enhancers
- `browsers/src/features/open-in-new-tab/` — `links.ts` pure URL helpers
- `browsers/src/features/repo-tools/` — CI badge/repo-link injection
- `browsers/src/features/floating-widget/` — in-page control widget
- `browsers/src/{settings,shared}/` — settings storage, cross-browser storage
  compatibility, cache, and logger
- `browsers/dist/v2` + `dist/v3` — built bundles; `download/` — packaged
  `github-companion-v{2,3}.{zip,xpi,crx}` artifacts

## Commands

Run inside `browsers/` (install from repo root first):

```bash
pnpm typecheck && pnpm lint:check && pnpm test
pnpm build            # lint/format + webpack -> dist/v2 + dist/v3 + artifacts
make lint && make zip|xpi|crx   # web-ext lint + package artifacts
```

Ships as **two variants**: MV3 (`dist/v3`, Chrome/Edge/Firefox ≥ 109) and MV2
(`dist/v2`, Firefox legacy / older Chrome).

## Conventions

- Keep both manifest variants in sync; artifact names
  `github-companion-v{2,3}.{zip,xpi,crx}` are a contract shared with
  `scripts/install*.sh` and the landing downloads page.
- CI-status lookups must stay cached (`storage.local`: 30 min for successes, 5
  min for failures) and degrade silently when the API is unreachable.
- Tests live in colocated `__tests__/` directories and `pnpm test` enforces 80%
  v8 coverage thresholds.
