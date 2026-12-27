# 04 — Architecture

- **`src/content/index.ts`** — capture-phase click interceptor on `<all_urls>`;
  routes GitHub-link clicks to new tabs and bootstraps GitHub repo enhancers.
- **`src/features/open-in-new-tab/links.ts`** — pure URL classification
  (`isGitHubUrl`, `isGitHubWidgetUrl`, `githubUrlFromAnchor`); unit-tested.
- **`src/settings/storage.ts`** — `isEnabled`/`setEnabled`/`onEnabledChanged`
  over `storage.sync['enabled']`.
- **`src/features/floating-widget/widget.ts`** — in-page Shadow DOM controls on
  GitHub-hosted surfaces: toggle, quick actions, status, and explainer copy.
- **`src/shared/logger.ts`** — debug logging, stripped to warn/error in
  production.
- **`public/manifest/v2|v3/`** — per-variant manifests.
- **`webpack.config.ts`** — dual build → `dist/v2` + `dist/v3`; webpack emits
  per-variant extension bundles.
- **`Makefile`** — `build`/`package`/`zip`/`xpi`/`crx`/`lint` → `download/`
  artifacts.
- **`assets/`** — branding SVGs; `svg-to-png.sh` + `sync-assets.sh`.

---

## Package

`packages/extensions/browsers` — `@github-companion/browser`, dual MV2/MV3
webpack build.

## Modules

| File                                     | Role                                           |
| ---------------------------------------- | ---------------------------------------------- |
| `src/content/index.ts`                   | Capture-phase click interceptor (`<all_urls>`) |
| `src/features/open-in-new-tab/links.ts`  | Pure URL classification (unit-tested)          |
| `src/settings/storage.ts`                | `enabled` over `storage.sync`                  |
| `src/features/floating-widget/widget.ts` | In-page control widget                         |
| `src/shared/logger.ts`                   | Debug logging (stripped in production)         |
| `public/manifest/v2\|v3`                 | Per-variant manifests                          |
| `webpack.config.ts`                      | Dual build → `dist/v2` + `dist/v3`             |
| `Makefile`                               | build/package/zip/xpi/crx/lint                 |

## Data flow

```
click anywhere ──► content/index.ts (capture phase)
                      │ isGitHubUrl(anchor)? && isEnabled()?
                      ▼
              open github.com link in new tab
                      │ (modifier clicks / target=_blank respected)
```

## Key decisions

- **Dependency-free:** only Web Extension APIs — no remote code, analytics,
  telemetry.
- **Pure feature libs:** URL parsing/classification and CI state mapping are
  side-effect-free for unit testing.
- **Dual manifests:** one codebase → MV2 (`dist/v2`) + MV3 (`dist/v3`).
- **Silent by default:** cheap content script; debug logs stripped in
  production.

---

## Desktop apps

`packages/apps/desktop/tauri` packages the former landing `/apps` routes as a
standalone Next.js static export plus a thin Tauri 2 shell. The frontend calls
the GitHub REST/GraphQL APIs directly from the webview; tokens remain in the
app's local storage. The Rust shell separates application construction from the
platform event loop so construction can be unit-tested with Tauri's mock
runtime. macOS packaging produces `GitHub Companion.app` and the release DMG
consumed by `scripts/install.sh --desktop-tauri`.

`packages/apps/desktop/rune` implements the same product surfaces natively with
Rust, Rune, and rune-kit — no webview. It is a standalone crate outside the root
Cargo workspace with its own lockfile. GitHub REST/GraphQL requests run on
background workers and return through the app handle with generation checks; the
entered token is kept only in memory. macOS packaging produces
`GitHub Companion.app` and the release DMG consumed by
`scripts/install.sh --desktop-rune`.
