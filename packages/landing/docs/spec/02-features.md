# 02 — Features

| Feature           | Component                            | Description                           |
| ----------------- | ------------------------------------ | ------------------------------------- |
| Link interception | `src/content.ts`                     | Capture-phase click interceptor       |
| URL classify      | `src/lib/links.ts`                   | `isGitHubUrl`/`githubUrlFromAnchor`   |
| Settings          | `src/lib/settings.ts`                | `enabled` in `storage.sync`           |
| Popup             | `src/popup.ts` + `public/popup.html` | Toggle + status line                  |
| Dual manifests    | `public/manifest/v2                  | v3`                                   | Per-variant manifests |
| Branding          | `assets/`                            | SVG sources + svg-to-png/sync scripts |
| Packaging         | `Makefile`                           | build/package/zip/xpi/crx/lint        |
| Installers        | `scripts/`                           | install.sh + install-local.sh         |
