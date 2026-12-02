# 03 — User Stories

- **As a GitHub user**, I want GitHub links to open in a new tab.
  *Acceptance:* clicking a github.com link opens a new tab; the current
  page stays.
- **As a user**, I want modifier clicks respected. *Acceptance:*
  cmd/ctrl/shift/alt-click and `target="_blank"` behave natively.
- **As a user**, I want to disable it. *Acceptance:* popup toggle writes
  `enabled` to `storage.sync`; content script honours it.
- **As a user on legacy Firefox**, I want the MV2 build. *Acceptance:*
  `dist/v2` manifest + artifacts install on older browsers.
- **As a maintainer**, I want pure URL logic tested. *Acceptance:*
  `lib/links.ts` has vitest coverage under jsdom.
