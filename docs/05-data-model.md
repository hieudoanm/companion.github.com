# 05 — Data Model

- **Settings** — `storage.sync['enabled']` (boolean, default on).
- **CI cache** — `storage.local` entries keyed by repository/branch, storing the
  latest workflow-run state, timestamp, optional ETag, and failure marker.
- **URL classification** — `isGitHubUrl`/`githubUrlFromAnchor` pure functions
  over anchor hrefs; no persisted state.
- **Artifacts** — `github-companion-v{2,3}.{zip,xpi,crx}` in
  `packages/extensions/browsers/download/` (gitignored build output).
- **Branding** — canonical SVGs in `assets/branding`; rendered PNGs are
  generated artifacts synced into the extension `public/icons/`.
