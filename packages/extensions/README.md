# packages/extensions — GitHub Companion browser extension

`@github-companion/browser` — browser extension that makes github.com nicer
to use. TypeScript, webpack dual build, vitest. See
`browsers/AGENTS.md` for details.

## Features

- **Open GitHub links in a new tab** — intercepts clicks on github.com links
  from external sites; on github.com itself links navigate normally.
- **Repo page enhancer** — on `github.com/<owner>/<repo>` injects a
  repositories link + CI status badge next to the Public/Private badge.
- **Profile repositories list** — per-repo CI pill after each repo-name link
  on `?tab=repositories` (same API + 5 min `storage.local` cache; re-scans on
  Turbo navigations and DOM mutations).

## Layout

- `browsers/src/content/index.ts` — click interceptor, repo-page and
  profile-list enhancers
- `browsers/src/features/open-in-new-tab/` — `links.ts` pure URL helpers
- `browsers/src/features/repo-tools/` — CI badge/repo-link injection
- `browsers/src/{settings,popup,shared}/` — settings, popup UI, shared
  constants/logger
- `browsers/dist/v2` + `dist/v3` — built bundles; `download/` — packaged
  `github-companion-v{2,3}.{zip,xpi,crx}` artifacts

## Commands

Run inside `browsers/` (install from repo root first):

```bash
pnpm typecheck && pnpm lint:check && pnpm test
pnpm build            # webpack -> dist/v2 + dist/v3
make lint && make zip|xpi|crx   # web-ext lint + package artifacts
```

Ships as **two variants**: MV3 (`dist/v3`, Chrome/Edge/Firefox ≥ 109) and MV2
(`dist/v2`, Firefox legacy / older Chrome).

## Conventions

- Keep both manifest variants in sync; artifact names
  `github-companion-v{2,3}.{zip,xpi,crx}` are a contract shared with
  `scripts/install*.sh` and the landing downloads page.
- CI-status lookups must stay cached (`storage.local`, 5 min) and degrade
  silently when the API is unreachable.
