---
title: Installation
order: 2
---

# Installation

`github.com` ships three installable components. Pick the ones you need.

## Browser extension — GitHub Companion

Opens github.com links in a new tab when clicked from other sites, adds an
owner-repositories link and CI badge on repo pages, and shows per-repo CI pills
on profile repository lists.

| Browser                  | Variant | Guide                                                      |
| ------------------------ | ------- | ---------------------------------------------------------- |
| Chrome / Edge / Chromium | MV3     | [Extension install](../guides/how-to-install-extension.md) |
| Firefox ≥ 109            | MV3     | [Extension install](../guides/how-to-install-extension.md) |
| Older browsers (no MV3)  | MV2     | [Extension install](../guides/how-to-install-extension.md) |

Prebuilt artifacts:
[downloads](https://hieudoanm.github.io/companion.github.com/downloads/).
Scripted install: `scripts/install.sh` (release) or `scripts/install-local.sh`
(local build).

## CLI — `github`

Terminal dashboard (repos + PRs with squash-merge), repo/PR listers, doc
generators (LICENSE, .gitignore, CODE_OF_CONDUCT), and a languages-usage SVG
renderer.

| Platform            | Asset                                   | Guide                                                          |
| ------------------- | --------------------------------------- | -------------------------------------------------------------- |
| Linux x86_64        | `cli-github-x86_64-unknown-linux-gnu`   | [Linux](../guides/how-to-install-cli-linux.md)                 |
| macOS Apple Silicon | `cli-github-aarch64-apple-darwin`       | [macOS Silicon](../guides/how-to-install-cli-macos-silicon.md) |
| macOS Intel         | `cli-github-x86_64-apple-darwin`        | [macOS Intel](../guides/how-to-install-cli-macos-intel.md)     |
| Windows x86_64      | `cli-github-x86_64-pc-windows-msvc.exe` | [Windows](../guides/how-to-install-cli-windows.md)             |

## Browser apps

[Wrapped](https://hieudoanm.github.io/companion.github.com/apps/wrapped/),
[Dashboard](https://hieudoanm.github.io/companion.github.com/apps/dashboard/),
and
[My Following](https://hieudoanm.github.io/companion.github.com/apps/following/)
need no install — they run on this site. Each asks for a GitHub token once and
stores it in `localStorage`.
