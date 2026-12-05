# 05 — Data Model

- **Settings** — `storage.sync['enabled']` (boolean, default on).
- **URL classification** — `isGitHubUrl`/`githubUrlFromAnchor` pure functions
  over anchor hrefs; no persisted state.
- **Artifacts** — `github-companion-v{2,3}.{zip,xpi,crx}` in `download/`
  (gitignored build output).
- **Branding** — canonical SVGs in `assets/branding`; rendered PNGs are
  generated artifacts synced into the extension `public/icons/`.
