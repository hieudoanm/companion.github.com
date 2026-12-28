# 04 — Architecture

- **`typescript/src/content/index.ts`** — capture-phase click interceptor on
  `<all_urls>`; routes GitHub-link clicks to new tabs and bootstraps GitHub repo
  enhancers.
- **`typescript/src/features/open-in-new-tab/links.ts`** — pure URL
  classification (`isGitHubUrl`, `isGitHubWidgetUrl`, `githubUrlFromAnchor`);
  unit-tested.
- **`typescript/src/settings/storage.ts`** — `isEnabled`/`setEnabled`/
  `onEnabledChanged` over `storage.sync['enabled']`.
- **`typescript/src/features/floating-widget/widget.ts`** — in-page Shadow DOM
  controls on GitHub-hosted surfaces: toggle, quick actions, status, and
  explainer copy.
- **`typescript/src/shared/logger.ts`** — debug logging, stripped to warn/error
  in production.
- **`typescript/public/manifest/v2|v3/`** — per-variant manifests.
- **`typescript/webpack.config.ts`** — dual build → `typescript/dist/v2` +
  `typescript/dist/v3`; webpack emits per-variant extension bundles.
- **`typescript/Makefile`** — TypeScript `build`/`package`/`zip`/`xpi`/`crx`
  ownership → `download/` artifacts.
- **`swift/Makefile`** — Safari wrapper packaging from the generated MV3 build.
- **`assets/`** — branding SVGs; `svg-to-png.sh` + `sync-assets.sh`.

---

## Package

`packages/extensions/browsers` — `@github-companion/browser` workspace. The
TypeScript extension lives in `typescript/`; the Swift/Xcode Safari wrapper
lives in `swift/` and consumes only the generated MV3 artifact.

## Modules

| File                                                | Role                                                     |
| --------------------------------------------------- | -------------------------------------------------------- |
| `typescript/src/content/index.ts`                   | Capture-phase click interceptor (`<all_urls>`)           |
| `typescript/src/features/open-in-new-tab/links.ts`  | Pure URL classification (unit-tested)                    |
| `typescript/src/settings/storage.ts`                | `enabled` over `storage.sync`                            |
| `typescript/src/features/floating-widget/widget.ts` | In-page control widget                                   |
| `typescript/src/shared/logger.ts`                   | Debug logging (stripped in production)                   |
| `typescript/public/manifest/v2\|v3`                 | Per-variant manifests                                    |
| `typescript/webpack.config.ts`                      | Dual build → `typescript/dist/v2` + `typescript/dist/v3` |
| `typescript/Makefile` / `swift/Makefile`            | Split TypeScript/Safari build ownership                  |

## Data flow

```
click anywhere ──► typescript/src/content/index.ts (capture phase)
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
- **Split build ownership:** `typescript/` owns the web-extension source,
  webpack build, tests, manifests, and zip/xpi/crx artifacts; `swift/` owns the
  Safari wrapper and consumes only `typescript/dist/v3`.
- **Dual manifests:** one codebase → MV2 (`typescript/dist/v2`) + MV3
  (`typescript/dist/v3`).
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
