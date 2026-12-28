# 01 — Requirements

## Functional requirements

- **FR-1** Intercept clicks on GitHub links (`github.com` and related hosts) and
  open them in a new tab.
- **FR-2** Respect modifier clicks (`meta`/`ctrl`/`shift`/`alt`) and
  `target="_blank"` anchors — the browser already handles those.
- **FR-3** `enabled` toggle in `storage.sync` (default on; `isEnabled()` treats
  anything but explicit `false` as enabled).
- **FR-4** Floating-widget UI on `github.com`, `github.io`, and
  `githubusercontent.com` hosts (including subdomains): toggle, quick actions,
  status line, and explainer copy. No visible widget on unrelated sites.
- **FR-5** Dual builds: MV3 (`typescript/dist/v3`, Chrome/Edge/Firefox ≥109) and
  MV2 (`typescript/dist/v2`, Firefox legacy / older Chrome).
- **FR-6** Content script matches `<all_urls>`; permissions: `storage` (v3) /
  `storage` + `<all_urls>` (v2).
- **FR-7** Artifacts `github-companion-v{2,3}.{zip,xpi,crx}` — CI and
  `scripts/install.sh` depend on that naming.
- **FR-8** Install scripts: `install.sh` (release artifacts) +
  `install-local.sh` (local build).

## Non-functional requirements

- **NFR-1** Zero runtime dependencies; no remote code, analytics, or telemetry.
- **NFR-2** Content scripts cheap and silent — debug logging stripped in
  production builds (`typescript/src/shared/logger.ts` → warn/error only).
- **NFR-3** `pnpm typecheck`/`lint`/`test`/`build` green; `web-ext lint` clean
  on `typescript/dist/v2`; `make package` → all six artifacts.
- **NFR-4** URL classification stays pure in
  `typescript/src/features/open-in-new-tab/links.ts` for unit testing; tests
  live in colocated `__tests__/` directories with 80% coverage thresholds.
