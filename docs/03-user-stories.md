# 03 — User Stories

- **As a GitHub user**, I want GitHub links to open in a new tab. _Acceptance:_
  clicking a github.com link opens a new tab; the current page stays.
- **As a user**, I want modifier clicks respected. _Acceptance:_
  cmd/ctrl/shift/alt-click and `target="_blank"` behave natively.
- **As a user**, I want to disable it. _Acceptance:_ floating-widget toggle
  writes `enabled` to `storage.sync`; content script honours it.
- **As a user on legacy Firefox**, I want the MV2 build. _Acceptance:_
  `typescript/dist/v2` manifest + artifacts install on older browsers.
- **As a maintainer**, I want pure URL logic tested. _Acceptance:_
  `features/open-in-new-tab/links.ts` has vitest coverage under jsdom.
