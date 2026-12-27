# GitHub Companion

Browser extension for GitHub: open GitHub links in a new tab when they are
clicked from other sites, and decorate GitHub repository surfaces with owner
repository links plus live CI status badges.

## Features

- Click any `github.com` link while browsing **other sites** → opens in a new
  tab; on `github.com` itself, links navigate normally in the same tab
- Covers `github.com`, `gist.github.com`, `*.githubusercontent.com` and other
  GitHub-owned hosts
- Ctrl/Cmd/Shift/Alt-click keeps native browser behaviour
- Links already targeting `_blank` are untouched
- Floating in-page widget near the top-right of `github.com`, `github.io`, and
  `githubusercontent.com` tabs (including subdomains):
  - expands on hover, focus, or its launcher button
  - **Back to Top** and **Refresh** quick actions
  - enable/disable toggle persisted in `storage.sync`
  - status line plus a short explanation of the interception rules
  - rendered inside Shadow DOM so page styles do not leak into the controls
- On `github.com/<owner>/<repo>` pages, injects next to the Public/Private
  badge:
  - a **Repositories** link → `github.com/<owner>?tab=repositories`
  - a **CI badge** → repo Actions page, showing the latest workflow-run state
    (passing / failing / running) fetched from `api.github.com` and cached in
    `storage.local`
- On `github.com/<owner>?tab=repositories` (and `/orgs/<org>/repositories`),
  injects a **CI pill** after each repo-name link → `/{owner}/{repo}/actions`,
  same API + cache; re-scans on Turbo navigations and DOM mutations
- Manifest V3 (Chromium/Firefox ≥ 109) + V2 (legacy) built from one source
- No tracking, no remote code — content scripts + the public GitHub API only

There is no toolbar popup: the floating widget is the extension's control
surface.

## Development

```bash
pnpm install
pnpm typecheck
pnpm test             # vitest + v8 coverage; 80% thresholds
pnpm lint:check
pnpm format:check
pnpm build            # → dist/v2 + dist/v3, then packaged artifacts
make lint             # web-ext lint both builds
make zip xpi crx      # → download/ artifacts
```

Load `dist/v3` unpacked via `chrome://extensions`, or install the packaged
`.zip` / `.xpi` / `.crx` from `download/`.

## Layout

- `src/content/index.ts` — bootstraps the floating widget, click interceptor,
  repo-page enhancer, and profile repositories-list badge injector
- `src/features/floating-widget/widget.ts` — Shadow DOM floating controls
- `src/features/open-in-new-tab/links.ts` — GitHub link and widget-host
  detection (pure, unit-tested)
- `src/features/repo-tools/repo.ts` — path parsing (`/{owner}/{repo}`,
  profile/org repos tab) + URL builders (pure)
- `src/features/repo-tools/ci.ts` — workflow-run → badge-state mapping (pure)
- `src/settings/storage.ts` — `storage.sync` `enabled` flag helpers and change
  listener
- `src/shared/extension-api.ts` — Chrome callback/Firefox promise storage
  compatibility helpers
- `src/shared/kv.ts` — `storage.local` get/set helpers for the CI cache
- `src/shared/logger.ts` — production-aware prefixed logging
- `src/**/__tests__/` — colocated Vitest/jsdom unit tests
- `public/manifest/v2|v3` — per-variant manifests
- `webpack.config.ts` — dual build → `dist/v2` + `dist/v3`
