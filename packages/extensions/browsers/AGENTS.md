# AGENTS.md — packages/extensions/browsers

Scope: the `@companion.github.com/browser` extension, shipped to users as
**GitHub Companion**. Two jobs: intercept clicks on GitHub links from **external
sites** and open them in a new tab (on github.com itself, links navigate
normally); and on `github.com/<owner>/<repo>` pages inject a repositories link +
CI status badge next to the Public/Private badge. Profile `?tab=repositories`
lists get a per-repo CI pill after each repo-name link (same API +
`storage.local` cache, re-scans on Turbo navigations and DOM mutations). Ships
as **two variants**: MV3 (`typescript/dist/v3`, Chrome/Edge/Firefox ≥ 109) and
MV2 (`typescript/dist/v2`, Firefox legacy / older Chrome).

## Structure

- `typescript/` — webpack + TypeScript WebExtension package, tests and manifests
- `typescript/src/content/index.ts` — widget bootstrap, click interceptor,
  repo/profile enhancers
- `typescript/src/features/floating-widget/` — Shadow DOM in-page controls;
  there is no toolbar popup
- `typescript/src/features/open-in-new-tab/` — `links.ts` link/widget host
  classification, pure
- `typescript/src/features/repo-tools/` — `repo.ts` URL parsing + `ci.ts` badge
  state, pure
- `typescript/src/settings/storage.ts` — `isEnabled`/`setEnabled`/
  `onEnabledChanged` over extension storage
- `typescript/src/shared/` — cross-browser storage helpers, `kv.ts` cache,
  `logger.ts`
- `typescript/src/**/__tests__/` — colocated Vitest/jsdom tests
- `typescript/public/manifest/` — `v2`/`v3` per-variant manifests in sync
- `typescript/public/icons/` — PNG sizes + `icon.svg` source
- `typescript/webpack.config.ts` — dual build → `typescript/dist/v2` +
  `typescript/dist/v3`
- `swift/` — SwiftUI host app, Safari web-extension handler and Xcode project
- `swift/Resources/` — generated copy of `typescript/dist/v3`; do not edit it
- `download/` — final shared artifacts: `github-companion-v{2,3}.{zip,xpi,crx}`
  plus Safari zip

Dependency direction is artifact-based:
`typescript/src → typescript/dist/v3 → swift/Resources → Safari .appex/.app`.

## Commands

Run from `packages/extensions/browsers`:

```bash
make build          # webpack → typescript/dist/v2 + typescript/dist/v3
make package        # + download/github-companion-v{2,3}.{zip,xpi,crx}
make safari         # refresh TypeScript build, copy to swift/Resources, xcodebuild
```

The root `Makefile` only delegates; TypeScript build/packaging ownership lives
in `typescript/Makefile`, Safari packaging ownership lives in `swift/Makefile`.

TypeScript package commands (run inside `typescript/` or through the root
Makefile delegates):

```bash
pnpm install
pnpm run typecheck  # tsc --noEmit
pnpm run test       # vitest + v8 coverage, jsdom; 80% thresholds
pnpm run lint       # eslint --fix (use lint:check in CI)
pnpm run format     # prettier
```

Validate the Firefox/legacy manifest directly after a build:

```bash
(cd typescript && pnpm exec web-ext lint --source-dir dist/v2)
```

## Conventions

- User-visible extension naming is exactly **GitHub Companion**. Package and
  artifact identifiers stay `github-companion`/`@companion.github.com/browser`.
- TypeScript only; webpack emits per-variant bundles into `typescript/dist/`.
- Use the `@/` import alias for `src/` modules rather than relative parent
  imports; the alias is configured in `typescript/tsconfig.json`, webpack, and
  Vitest.
- No runtime dependencies and no remote code — content scripts use only Web
  Extension APIs; keep it that way (no analytics, no telemetry).
- There is no toolbar popup. Controls belong in
  `typescript/src/features/floating-widget/widget.ts` and use Shadow DOM. The
  widget and visual GitHub UI mount only on `github.com`, `github.io`, and
  `githubusercontent.com` hosts (including subdomains); the content script stays
  on `<all_urls>` so external-site link interception still works.
- Interception rules live in `typescript/src/content/index.ts`; URL
  classification lives in `typescript/src/features/open-in-new-tab/links.ts` —
  keep the lib pure so it stays unit-testable under vitest/jsdom.
- Respect modifier clicks (`meta`/`ctrl`/`shift`/`alt`) and `target="_blank"`
  anchors — the browser already does the right thing there.
- `storage.sync` key `enabled` defaults to on; `isEnabled()` treats anything but
  explicit `false` as enabled. `onEnabledChanged` keeps open pages in sync.
- Tests live in a `__tests__/` directory beside the unit they cover. Coverage
  must stay at or above 80% for statements, branches, functions, and lines.
- Manifests: content script matches `<all_urls>`; `permissions` is `storage`
  only (v3) / `storage` + `<all_urls>` (v2). Neither manifest should contain
  `action` or `browser_action` popup entries.
- Debug logging goes through `typescript/src/shared/logger.ts` — it self-strips
  to warn/error in production builds.
- Artifacts are named `github-companion-v{2,3}.{zip,xpi,crx}` — CI and
  `scripts/install.sh` depend on that naming.
- Swift packaging consumes only `typescript/dist/v3`. Do not make Xcode depend
  on TypeScript sources, and do not edit generated `swift/Resources` files.

## Validation

`pnpm typecheck` + `pnpm test` + `pnpm lint:check` clean inside `typescript/`;
`web-ext lint` at 0 errors on `typescript/dist/v2`; `make package` produces all
six Chromium/Firefox artifacts in `download/`.
