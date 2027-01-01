# 12 — Operations

See the package `AGENTS.md` for detailed conventions.

- **Artifact naming:** `github-companion-v{2,3}.{zip,xpi,crx}` is a contract —
  CI staging and `install.sh` depend on it.
- **Privacy invariant:** no remote code, analytics, or telemetry — content
  scripts use only Web Extension APIs.
- **Production stripping:** debug logging self-strips to warn/error — keep
  `typescript/src/shared/logger.ts` behaviour.
- **Manifest sync:** keep name/version/description in sync across `manifest/v2`
  and `manifest/v3`.
- **Cheap content script:** matches `<all_urls>` — interception must stay cheap
  and silent.
- **Rollback:** release artifacts immutable.

---

## Build & verify

```bash
pnpm install
pnpm typecheck && pnpm lint && pnpm test && pnpm build
pnpm --filter @companion.github.com/browser package   # dist + zip/xpi/crx
cd packages/extensions/browsers/typescript && pnpm exec web-ext lint --source-dir dist/v2
```

## Install

```bash
./scripts/install.sh [--chrome|--firefox] [DEST]        # release artifacts
./scripts/install-local.sh …                            # build from source
```

## Assets

`assets/svg-to-png.sh` renders PNGs; `assets/sync-assets.sh` copies branding
into consumers (extension `typescript/public/icons/`).

## Debugging

- Interception not firing: check `isGitHubUrl` classification and the `enabled`
  setting; modifier clicks are intentionally native.
- Manifest drift: keep v2/v3 name/version/description in sync.
- Artifact issues: verify `github-companion-v{2,3}` naming — install scripts and
  CI depend on it.
