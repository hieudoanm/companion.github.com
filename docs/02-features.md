# 02 — Features

| Feature           | Component                       | Description                           |
| ----------------- | ------------------------------- | ------------------------------------- |
| Link interception | `src/content/index.ts`          | Capture-phase click interceptor       |
| URL classify      | `src/features/open-in-new-tab/` | `isGitHubUrl`/`githubUrlFromAnchor`   |
| Settings          | `src/settings/storage.ts`       | `enabled` in `storage.sync`           |
| Floating widget   | `src/features/floating-widget/` | Toggle + quick actions                |
| Dual manifests    | `public/manifest/v2\|v3`        | Per-variant manifests                 |
| Branding          | `assets/`                       | SVG sources + svg-to-png/sync scripts |
| Packaging         | `Makefile`                      | build/package/zip/xpi/crx/lint        |
| Installers        | `scripts/`                      | install.sh + install-local.sh         |
