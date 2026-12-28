# 11 — Deployment

- **Artifacts:** `make package` →
  `packages/extensions/browsers/download/github-companion-v{2,3}.{zip,xpi,crx}`;
  CI publishes the `latest` GitHub release.
- **Install:** `scripts/install.sh [--chrome|--firefox|…] [DEST]` (release
  artifacts); `scripts/install-local.sh` builds from source.
- **Checks:** `pnpm typecheck && pnpm lint && pnpm test && pnpm build`;
  `web-ext lint` clean on `packages/extensions/browsers/typescript/dist/v2`.
