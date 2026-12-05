# 00 — Overview

Product vision and scope for `companion.github.com` (GitHub Companion).

- **What it is:** a browser extension that improves github.com —
  currently intercepting clicks on GitHub links to open them in a new
  tab automatically.
- **Why it exists:** GitHub links in feeds/docs often navigate away;
  forcing new-tab keeps context.
- **Surfaces:** `packages/extensions/browsers` (`@github-companion/
browser`, dual MV2/MV3 webpack build), `assets/` branding,
  `scripts/install*.sh`.
- **Scope boundary:** dependency-free — content scripts and popup use
  only Web Extension APIs; no remote code, analytics, or telemetry.
