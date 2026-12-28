# 00 — Overview

Product vision and scope for `companion.github.com` (GitHub Companion).

- **What it is:** browser extensions and local-first desktop apps that improve
  github.com — the extension intercepts clicks on GitHub links to open them in a
  new tab automatically, while the desktop apps expose repository dashboards,
  pull/issue/action/artifact/release views, Wrapped, and following data.
- **Why it exists:** GitHub links in feeds/docs often navigate away; forcing
  new-tab keeps context, and local desktop surfaces make routine GitHub state
  easier to inspect without sending tokens to a backend.
- **Surfaces:** `packages/extensions/browsers` (`@github-companion/browser`,
  split into a TypeScript/webpack extension and a Swift Safari wrapper),
  `packages/apps/desktop/tauri` (`@github-companion/desktop-tauri`, local-first
  desktop apps), `packages/apps/desktop/rune` (native Rust/Rune desktop app),
  `packages/landing` (marketing/downloads site), `assets/` branding,
  `scripts/install*.sh`.
- **Scope boundary:** dependency-free — content scripts use only Web Extension
  APIs; no remote code, analytics, or telemetry.
