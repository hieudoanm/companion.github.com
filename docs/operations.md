# Operations — github.com (GitHub Companion)

## Build & verify

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @githubcompanion/browser package   # dist + zip/xpi/crx
cd packages/extensions/browsers && make lint     # web-ext lint dist/v2+v3
```

## Install

```bash
./scripts/install.sh [--chrome|--firefox] [DEST]        # release artifacts
./scripts/install-local.sh …                            # build from source
```

## Assets

`assets/svg-to-png.sh` renders PNGs; `assets/sync-assets.sh` copies
branding into consumers (extension `public/icons/`).

## Debugging

- Interception not firing: check `isGitHubUrl` classification and the
  `enabled` setting; modifier clicks are intentionally native.
- Manifest drift: keep v2/v3 name/version/description in sync.
- Artifact issues: verify `github-companion-v{2,3}` naming — install
  scripts and CI depend on it.
