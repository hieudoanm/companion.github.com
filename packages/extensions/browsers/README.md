# @githubcompanion/browser

GitHub Companion browser extension — always open github.com links in a new
tab, and decorate repo pages with an owner repositories link plus a live CI
status badges — on repo pages and on profile `?tab=repositories`
lists.

## Features

- Click any `github.com` link while browsing **other sites** → opens in a new
  tab; on `github.com` itself, links navigate normally in the same tab
- Covers `github.com`, `gist.github.com`, `*.githubusercontent.com` and other
  GitHub-owned hosts
- On `github.com/<owner>/<repo>` pages, injects next to the Public/Private
  badge:
  - a **Repositories** link → `github.com/<owner>?tab=repositories`
  - a **CI badge** → repo Actions page, showing the latest workflow-run state
    (passing / failing / running) fetched from `api.github.com` and cached in
    `storage.local` for 5 minutes
- On `github.com/<owner>?tab=repositories` (and `/orgs/<org>/repositories`),
  injects a **CI pill** after each repo-name link → `/{owner}/{repo}/actions`,
  same API + cache; re-scans on Turbo navigations and DOM mutations
- Ctrl/Cmd/Shift/Alt-click keeps native browser behaviour
- Links already targeting `_blank` are untouched
- Enable/disable toggle in the popup (persisted via `storage.sync`)
- Manifest V3 (Chromium/Firefox ≥ 109) + V2 (legacy) built from one source
- No tracking, no remote code — content scripts + the public GitHub API only

## Development

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build          # → dist/v2 + dist/v3, then packages artifacts
make lint           # web-ext lint both builds
make zip xpi crx    # → download/ artifacts
```

Load `dist/v3` unpacked via `chrome://extensions`, or install the packaged
`.zip` / `.xpi` / `.crx` from `download/`.

## Layout

- `src/content/index.ts` — click interceptor (capture phase, `document_idle`)
  - repo page enhancer + profile repositories-list badge injector
- `src/features/open-in-new-tab/links.ts` — GitHub host detection (pure,
  unit-tested)
- `src/features/repo-tools/repo.ts` — path parsing (`/{owner}/{repo}`,
  profile/org repos tab) + URL builders (pure)
- `src/features/repo-tools/ci.ts` — workflow-run → badge-state mapping (pure)
- `src/shared/kv.ts` — `storage.local` get/set helpers for the CI cache
- `src/settings/storage.ts` — `storage.sync` `enabled` flag helpers
- `src/popup/index.ts` + `public/popup.html|css` — enable toggle UI
- `public/manifest/v2|v3` — per-variant manifests
- `webpack.config.ts` — dual build → `dist/v2` + `dist/v3`
