# companion.github.com — Product Specification

Product strategy · Functional requirements · Architecture · Data model ·
Delivery roadmap

> This document is the product-strategy source. The normative implementation set
> is [`00`–`12`](#normative-documents). Where this document and the numbered
> documents disagree on implementation detail, the numbered documents govern.
> Detailed spec: [`spec.md`](spec.md).

## Normative documents

| #   | Document                                                 | Governs                                      |
| --- | -------------------------------------------------------- | -------------------------------------------- |
| 00  | [`00-overview.md`](00-overview.md)                       | Product vision and scope                     |
| 01  | [`01-requirements.md`](01-requirements.md)               | Functional/non-functional requirements       |
| 02  | [`02-features.md`](02-features.md)                       | User-visible behaviour                       |
| 03  | [`03-user-stories.md`](03-user-stories.md)               | User goals and acceptance scenarios          |
| 04  | [`04-architecture.md`](04-architecture.md)               | Extension structure, interception pipeline   |
| 05  | [`05-data-model.md`](05-data-model.md)                   | Settings, URL classification, artifacts      |
| 06  | [`06-api-specification.md`](06-api-specification.md)     | WebExtension APIs, message/settings contract |
| 07  | [`07-ui-ux-design.md`](07-ui-ux-design.md)               | Floating-widget UX, branding                 |
| 08  | [`08-tech-stack.md`](08-tech-stack.md)                   | Allowed technologies and dependency policy   |
| 09  | [`09-testing-strategy.md`](09-testing-strategy.md)       | Test layers, fixtures, acceptance criteria   |
| 10  | [`10-implementation-plan.md`](10-implementation-plan.md) | Phased delivery plan                         |
| 11  | [`11-deployment.md`](11-deployment.md)                   | CI, releases, install scripts                |
| 12  | [`12-operations.md`](12-operations.md)                   | Operations: monitoring, security, rollback   |

---

## 1. Product vision

GitHub Companion: browser extensions and local-first desktop apps that improve
github.com. The browser extension opens GitHub links in a new tab; the desktop
apps provide repository, pull/action, Wrapped, and following surfaces.

## 2. Target users

| Persona     | Primary need                  | Desired outcome              |
| ----------- | ----------------------------- | ---------------------------- |
| GitHub user | GitHub links open in new tabs | Automatic new-tab navigation |
| Visitor     | Install the extension         | `scripts/install*.sh`        |

## 3. Scope and priorities

- **P0** — Click interceptor for GitHub links, MV2+MV3 dual build,
  floating-widget toggle, branding assets, install scripts.
- **P1** — Additional github.com improvements.

## 4. Functional requirements

See [`01-requirements.md`](01-requirements.md).

## 5. User journeys

### Journey A — Open a GitHub link

1. Click a github.com link anywhere → it opens in a new tab automatically
   (respecting modifier clicks and `target="_blank"`).

### Journey B — Toggle the feature

1. Open the floating widget → toggle `enabled` in `storage.sync`.

## 6. Application surface

| Surface                        | Purpose                                                                 |
| ------------------------------ | ----------------------------------------------------------------------- |
| `packages/extensions/browsers` | `@companion.github.com/browser` — TypeScript extension + Safari wrapper |
| `packages/apps/cross/tauri`    | `@companion.github.com/tauri` — Next.js + Tauri apps                    |
| `packages/apps/cross/rune`     | Native Rust/Rune desktop app                                            |
| `packages/landing`             | `@companion.github.com/landing` — static marketing/downloads site       |
| `assets/`                      | Branding SVG sources + sync scripts                                     |
| `scripts/`                     | `install.sh` / `install-local.sh`                                       |
| `.github/workflows/`           | Browser/CLI/landing/desktop checks + release automation                 |

## 7. Technical architecture

See [`04-architecture.md`](04-architecture.md) .

## 8. Current implementation status

Implemented: capture-phase click interceptor, pure URL classification lib,
settings toggle, floating-widget UI, dual MV2/MV3 webpack build, branding
pipeline, install scripts, landing site, CLI, and the standalone desktop app
shells.

## 9. Non-functional requirements

See [`01-requirements.md`](01-requirements.md).

## 10. Design and UX

See [`07-ui-ux-design.md`](07-ui-ux-design.md).

## 11. Testing strategy

See [`09-testing-strategy.md`](09-testing-strategy.md).

## 12. Deployment

See [`11-deployment.md`](11-deployment.md) and
[`12-operations.md`](12-operations.md).

## 13. Contributing

See [`CONTRIBUTING.md`](../CONTRIBUTING.md) and [`AGENTS.md`](../AGENTS.md).

## 14. License

See [LICENSE](../LICENSE) (MIT).
