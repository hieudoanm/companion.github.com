# AGENTS.md — packages/extensions/browsers

Scope: the `@githubcompanion/browser` extension. Two jobs: intercept clicks on
GitHub links from **external sites** and open them in a new tab (on github.com
itself, links navigate normally); and on `github.com/<owner>/<repo>`
pages inject a repositories link + CI status badge next to the Public/Private
badge; profile `?tab=repositories` lists get a per-repo CI pill after each
repo-name link (same API + 5 min `storage.local` cache, re-scans on Turbo
navigations and DOM mutations). Ships as **two variants**: MV3 (`dist/v3`, Chrome/Edge/Firefox ≥ 109)
and MV2 (`dist/v2`, Firefox legacy / older Chrome).

## Structure

| Path                            | Holds                                                                 |
| ------------------------------- | --------------------------------------------------------------------- |
| `src/content/index.ts`          | Click interceptor, repo-page + profile-list enhancers                 |
| `src/features/open-in-new-tab/` | `links.ts` — `isGitHubUrl` / `githubUrlFromAnchor`, pure, unit-tested |
| `src/features/repo-tools/`      | `repo.ts` URL parsing + `ci.ts` badge state                           |
| `src/settings/storage.ts`       | `isEnabled`/`setEnabled` over `storage.sync` (`enabled`)              |
| `src/shared/`                   | `kv.ts` storage cache, `logger.ts`                                    |
| `src/popup/index.ts`            | Popup wiring: toggle + status line                                    |
| `public/popup.html              | css`                                                                  | Popup UI                                                      |
| `public/manifest/v2             | v3/`                                                                  | Per-variant manifests (keep name/version/description in sync) |
| `public/icons/`                 | PNG sizes + `icon.svg` source                                         |
| `webpack.config.ts`             | Dual build → `dist/v2` + `dist/v3`                                    |
| `Makefile`                      | `build`/`package`/`zip`/`xpi`/`crx`/`lint`                            |
| `dist/`, `download/`            | Build output + packaged artifacts (gitignored)                        |

## Commands

```bash
pnpm typecheck   # tsc --noEmit
pnpm test        # vitest (jsdom)
pnpm build       # webpack both variants + make artifacts
make lint        # web-ext lint dist/v2 + dist/v3
make package     # build + zip + xpi + crx → download/
```

## Conventions

- TypeScript only; `tsc` emits ES modules into `dist/` per variant — the
  extension has no bundler beyond webpack's per-file output.
- No runtime dependencies and no remote code — content scripts use only Web
  Extension APIs; keep it that way (no analytics, no telemetry).
- Interception rules live in `src/content/index.ts`; URL classification lives in
  `src/features/open-in-new-tab/links.ts` — keep the lib pure so it stays unit-testable under
  vitest/jsdom.
- Respect modifier clicks (`meta`/`ctrl`/`shift`/`alt`) and `target="_blank"`
  anchors — the browser already does the right thing there.
- `storage.sync` key `enabled` defaults to on; `isEnabled()` treats anything
  but explicit `false` as enabled.
- Manifests: content script matches `<all_urls>`; `permissions` is `storage`
  only (v3) / `storage` + `<all_urls>` (v2).
- Debug logging goes through `src/shared/logger.ts` — it self-strips to
  warn/error in production builds.
- Artifacts are named `github-companion-v{2,3}.{zip,xpi,crx}` — CI staging and
  `scripts/install.sh` depend on that naming.

## Validation

`pnpm typecheck` + `pnpm test` + `pnpm lint:check` clean; `web-ext lint` at
0 errors on `dist/v2`; `make package` produces all six artifacts.
