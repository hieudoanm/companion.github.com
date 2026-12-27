# Contributing

Thanks for helping improve GitHub Companion.

## Setup

```bash
pnpm install        # also installs husky hooks via the prepare script
```

Node `26.14.0` (`.nvmrc`) and pnpm `12.25.1` (`packageManager`).

## Checks

Run the full gate before opening a PR:

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Extension-specific checks live in `packages/extensions/browsers` — see its
`AGENTS.md` and `Makefile` (`make build`, `make package`, `web-ext lint`).

## Commits

Conventional Commits, enforced by commitlint on `commit-msg`:

```text
type(scope): subject
```

Examples: `feat(extension): open github links in new tab`,
`fix(widget): persist enabled state`, `docs: update install instructions`.

## Ground rules

- Keep changes focused; no unrelated formatting churn.
- The extension must stay dependency-free at runtime — no remote code, no
  analytics, no telemetry.
- Content scripts run on `<all_urls>`; keep them fast and silent in production
  builds.
