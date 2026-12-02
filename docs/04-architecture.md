# 04 — Architecture

See [`architecture.md`](architecture.md) and the package `AGENTS.md`.

- **`src/content.ts`** — capture-phase click interceptor on
  `<all_urls>`; routes GitHub-link clicks to new tabs.
- **`src/lib/links.ts`** — pure URL classification
  (`isGitHubUrl`, `githubUrlFromAnchor`); unit-tested.
- **`src/lib/settings.ts`** — `isEnabled`/`setEnabled` over
  `storage.sync['enabled']`.
- **`src/popup.ts`** + `public/popup.html|css` — toggle + status.
- **`src/utils/log.ts`** — debug logging, stripped to warn/error in
  production.
- **`public/manifest/v2|v3/`** — per-variant manifests.
- **`webpack.config.ts`** — dual build → `dist/v2` + `dist/v3`;
  `tsc` emits ES modules per variant.
- **`Makefile`** — `build`/`package`/`zip`/`xpi`/`crx`/`lint` →
  `download/` artifacts.
- **`assets/`** — branding SVGs; `svg-to-png.sh` + `sync-assets.sh`.
