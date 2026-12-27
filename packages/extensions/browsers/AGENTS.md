# AGENTS.md — packages/extensions/browsers

Scope: the `@github-companion/browser` extension, shipped to users as
**GitHub Companion**. Two jobs: intercept clicks on GitHub links from
**external sites** and open them in a new tab (on github.com itself, links
navigate normally); and on `github.com/<owner>/<repo>` pages inject a
repositories link + CI status badge next to the Public/Private badge. Profile
`?tab=repositories` lists get a per-repo CI pill after each repo-name link
(same API + `storage.local` cache, re-scans on Turbo navigations and DOM
mutations). Ships as **two variants**: MV3 (`dist/v3`, Chrome/Edge/Firefox ≥ 109) and MV2 (`dist/v2`, Firefox legacy / older Chrome).

## Structure

| Path                            | Holds                                                              |
| ------------------------------- | ------------------------------------------------------------------ |
| `src/content/index.ts`          | Widget bootstrap, click interceptor, repo/profile enhancers        |
| `src/features/floating-widget/` | Shadow DOM in-page controls; there is no toolbar popup             |
| `src/features/open-in-new-tab/` | `links.ts` — link/widget host classification, pure                 |
| `src/features/repo-tools/`      | `repo.ts` URL parsing + `ci.ts` badge state, pure                  |
| `src/settings/storage.ts`       | `isEnabled`/`setEnabled`/`onEnabledChanged` over extension storage |
| `src/shared/`                   | cross-browser storage helpers, `kv.ts` cache, `logger.ts`          |
| `src/**/__tests__/`             | Colocated Vitest/jsdom tests for each unit                         |
| `public/manifest/`              | `v2`/`v3` per-variant manifests in sync                            |
| `public/icons/`                 | PNG sizes + `icon.svg` source                                      |
| `webpack.config.ts`             | Dual build → `dist/v2` + `dist/v3`                                 |
| `Makefile`                      | `build`/`package`/`zip`/`xpi`/`crx`/`lint`                         |
| `dist/`, `download/`            | Build output + packaged artifacts (gitignored)                     |

## Commands

```bash
pnpm typecheck   # tsc --noEmit
pnpm test        # vitest + v8 coverage, jsdom; 80% thresholds
pnpm lint:check  # eslint without --fix
pnpm format:check
pnpm build       # webpack both variants + make artifacts
make lint        # web-ext lint dist/v2 + dist/v3
make package     # build + zip + xpi + crx → download/
```

## Conventions

- User-visible extension naming is exactly **GitHub Companion**. Package and
  artifact identifiers stay `github-companion`/`@github-companion/browser`.
- TypeScript only; webpack emits per-variant bundles into `dist/`.
- Use the `@/` import alias for `src/` modules rather than relative parent
  imports; the alias is configured in `tsconfig.json`, webpack, and Vitest.
- No runtime dependencies and no remote code — content scripts use only Web
  Extension APIs; keep it that way (no analytics, no telemetry).
- There is no toolbar popup. Controls belong in
  `src/features/floating-widget/widget.ts`, which mirrors the companion
  browser-extension floating-widget pattern and uses Shadow DOM. The widget and
  visual GitHub UI mount only on `github.com`, `github.io`, and
  `githubusercontent.com` hosts (including subdomains); the content script stays
  on `<all_urls>` so external-site link interception still works.
- Interception rules live in `src/content/index.ts`; URL classification lives
  in `src/features/open-in-new-tab/links.ts` — keep the lib pure so it stays
  unit-testable under vitest/jsdom.
- Respect modifier clicks (`meta`/`ctrl`/`shift`/`alt`) and `target="_blank"`
  anchors — the browser already does the right thing there.
- `storage.sync` key `enabled` defaults to on; `isEnabled()` treats anything
  but explicit `false` as enabled. `onEnabledChanged` keeps open pages in sync.
- Tests live in a `__tests__/` directory beside the unit they cover (for
  example `src/features/floating-widget/__tests__/widget.test.ts`). Coverage
  must stay at or above 80% for statements, branches, functions, and lines.
- Manifests: content script matches `<all_urls>`; `permissions` is `storage`
  only (v3) / `storage` + `<all_urls>` (v2). Neither manifest should contain
  `action` or `browser_action` popup entries.
- Debug logging goes through `src/shared/logger.ts` — it self-strips to
  warn/error in production builds.
- Artifacts are named `github-companion-v{2,3}.{zip,xpi,crx}` — CI staging and
  `scripts/install.sh` depend on that naming.

## Validation

`pnpm typecheck` + `pnpm test` + `pnpm lint:check` clean; `web-ext lint` at
0 errors on `dist/v2`; `make package` produces all six artifacts.
