# 06 — API Specification

`github.com` (the repo) has no owned API — the contract is WebExtension APIs and
the internal module surface.

## WebExtension APIs used

- `storage.sync` — `enabled` flag.
- Storage change events (`storage.onChanged`) keep open pages synchronized with
  the floating-widget toggle.

## Internal modules

- `features/open-in-new-tab/links.ts` — `isGitHubUrl(url)`,
  `githubUrlFromAnchor(anchor)`.
- `settings/storage.ts` — `isEnabled()`, `setEnabled(bool)`,
  `onEnabledChanged(callback)`.
- `shared/extension-api.ts` — compatibility wrapper for callback-based Chrome
  storage and promise-based Firefox storage.
- `shared/kv.ts` — `storage.local` helpers used for CI response caching.

## Artifacts

`github-companion-v{2,3}.{zip,xpi,crx}` — naming is a contract for CI and
`scripts/install.sh`.
