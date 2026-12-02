# @githubcompanion/browser

GitHub Companion browser extension — always open github.com links in a new
tab.

## Features

- Click any `github.com` link on any site → opens in a new tab
- Covers `github.com`, `gist.github.com`, `*.githubusercontent.com` and other
  GitHub-owned hosts
- Ctrl/Cmd/Shift/Alt-click keeps native browser behaviour
- Links already targeting `_blank` are untouched
- Enable/disable toggle in the popup (persisted via `storage.sync`)
- Manifest V3 (Chromium/Firefox ≥ 109) + V2 (legacy) built from one source
- No tracking, no remote code — pure content-script click interception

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

- `src/content.ts` — click interceptor (capture phase, `document_idle`)
- `src/lib/links.ts` — GitHub host detection (pure, unit-tested)
- `src/lib/settings.ts` — `storage.sync` `enabled` flag helpers
- `src/popup.ts` + `public/popup.html|css` — enable toggle UI
- `public/manifest/v2|v3` — per-variant manifests
- `webpack.config.ts` — dual build → `dist/v2` + `dist/v3`
