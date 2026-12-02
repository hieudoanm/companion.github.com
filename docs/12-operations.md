# 12 — Operations

See the package `AGENTS.md` for detailed conventions.

- **Artifact naming:** `github-companion-v{2,3}.{zip,xpi,crx}` is a
  contract — CI staging and `install.sh` depend on it.
- **Privacy invariant:** no remote code, analytics, or telemetry —
  content scripts use only Web Extension APIs.
- **Production stripping:** debug logging self-strips to warn/error —
  keep `src/utils/log.ts` behaviour.
- **Manifest sync:** keep name/version/description in sync across
  `manifest/v2` and `manifest/v3`.
- **Cheap content script:** matches `<all_urls>` — interception must
  stay cheap and silent.
- **Rollback:** release artifacts immutable.
