# Architecture — github.com (GitHub Companion)

## Package

`packages/extensions/browsers` — `@githubcompanion/browser`, dual
MV2/MV3 webpack build.

## Modules

| File                  | Role                                        |
| --------------------- | ------------------------------------------- |
| `src/content.ts`      | Capture-phase click interceptor (`<all_urls>`)|
| `src/lib/links.ts`    | Pure URL classification (unit-tested)       |
| `src/lib/settings.ts` | `enabled` over `storage.sync`               |
| `src/popup.ts`        | Popup wiring (toggle + status)              |
| `src/utils/log.ts`    | Debug logging (stripped in production)      |
| `public/manifest/v2|v3` | Per-variant manifests                 |
| `webpack.config.ts`   | Dual build → `dist/v2` + `dist/v3`          |
| `Makefile`            | build/package/zip/xpi/crx/lint              |

## Data flow

```
click anywhere ──► content.ts (capture phase)
                      │ isGitHubUrl(anchor)? && isEnabled()?
                      ▼
              open github.com link in new tab
                      │ (modifier clicks / target=_blank respected)
```

## Key decisions

- **Dependency-free:** only Web Extension APIs — no remote code,
  analytics, telemetry.
- **Pure lib:** `links.ts`/`settings.ts` are side-effect-free for
  unit testing.
- **Dual manifests:** one codebase → MV2 (`dist/v2`) + MV3 (`dist/v3`).
- **Silent by default:** cheap content script; debug logs stripped in
  production.
