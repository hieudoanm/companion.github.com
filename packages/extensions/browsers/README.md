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

Run from this directory after installing workspace dependencies:

```bash
make build           # webpack → typescript/dist/v2 + typescript/dist/v3
make package         # + download/github-companion-v{2,3}.{zip,xpi,crx}
make safari          # macOS: package the Swift/Safari wrapper
make typecheck
make test            # vitest + v8 coverage; 80% thresholds
make lint-check
make format-check
```

Load `typescript/dist/v3` unpacked via `chrome://extensions`, or install the
packaged `.zip` / `.xpi` / `.crx` from `download/`.

### Layout

```
typescript/
  Makefile               MV2/MV3 webpack build + zip/xpi/crx packaging
  webpack.config.ts      dual build → dist/v2 + dist/v3
  vitest.config.mts      80% coverage thresholds
  public/manifest/{v2,v3}/manifest.json
  public/icons/          PNG sizes + svg
  src/
    content/index.ts     click interceptor, repo/profile enhancers, widget boot
    features/
      floating-widget/   Shadow DOM in-page status/control panel
      open-in-new-tab/   GitHub link and widget-host detection (pure)
      repo-tools/        repo path parsing + CI badge state (pure)
    settings/storage.ts  chrome.storage.sync enabled flag
    shared/              cross-browser storage, cache, logger
  dist/v2 dist/v3        built extensions (gitignored)
swift/                   SwiftUI host app + Safari web-extension wrapper
  Makefile               Safari .app/.appex packaging
  project.yml            xcodegen source for the Xcode project
  App/                   SwiftUI host app
  Handler/               SafariWebExtensionHandler
  Resources/             generated copy of typescript/dist/v3 — do not edit
download/                final shared artifacts (gitignored)
```

Dependency direction is one-way and artifact-based:
`typescript/src → typescript/dist/v3 → swift/Resources → Safari .appex/.app`.

## License

MIT
