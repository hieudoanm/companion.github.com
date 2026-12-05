# 06 — API Specification

`github.com` (the repo) has no owned API — the contract is WebExtension APIs and
the internal module surface.

## WebExtension APIs used

- `storage.sync` — `enabled` flag.
- `tabs`/navigation — opening links in new tabs.
- Content-script message passing between `content.ts` and `popup.ts`.

## Internal modules

- `lib/links.ts` — `isGitHubUrl(url)`, `githubUrlFromAnchor(anchor)`.
- `lib/settings.ts` — `isEnabled()`, `setEnabled(bool)`.

## Artifacts

`github-companion-v{2,3}.{zip,xpi,crx}` — naming is a contract for CI and
`scripts/install.sh`.
