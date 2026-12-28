# 02 — Features

| Feature           | Component                                  | Description                           |
| ----------------- | ------------------------------------------ | ------------------------------------- |
| Link interception | `typescript/src/content/index.ts`          | Capture-phase click interceptor       |
| URL classify      | `typescript/src/features/open-in-new-tab/` | `isGitHubUrl`/`githubUrlFromAnchor`   |
| Settings          | `typescript/src/settings/storage.ts`       | `enabled` in `storage.sync`           |
| Floating widget   | `typescript/src/features/floating-widget/` | Toggle + quick actions                |
| Dual manifests    | `typescript/public/manifest/v2\|v3`        | Per-variant manifests                 |
| Branding          | `assets/`                                  | SVG sources + svg-to-png/sync scripts |
| Packaging         | `typescript/Makefile` + `swift/Makefile`   | Split web/Safari build ownership      |
| Installers        | `scripts/`                                 | install.sh + install-local.sh         |
