# GitHub Companion — release notes

## Browser extension

**New tab links** — always open github.com links in a new tab.

- Intercepts plain left-clicks on `github.com`, `gist.github.com`, and
  `*.githubusercontent.com` links on any site.
- Ctrl/Cmd/Shift/Alt-click keeps the browser's native behaviour.
- Links already targeting `_blank` are left alone.
- Enable/disable toggle in the extension popup (persisted via `storage.sync`).

### Downloads

| Browser          | File                      |
| ---------------- | ------------------------- |
| Chrome / Edge    | `github-companion-v3.zip` |
| Firefox ≥ 109    | `github-companion-v3.xpi` |
| Legacy (MV2)     | `github-companion-v2.zip` |
| Chrome Web Store | `github-companion-v3.crx` |

Or install straight from the repo:

```bash
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash
```

## CLI (`github`)

Dashboard TUI, `repos`, `pulls`, `merge`, `docs`, `languages` — token from
`GITHUB_TOKEN`/`GH_TOKEN` or `gh auth token`.

| Platform            | Asset                                    |
| ------------------- | ---------------------------------------- |
| Linux x86_64        | `cli-github-x86_64-unknown-linux-gnu`    |
| Linux ARM64         | `cli-github-aarch64-unknown-linux-gnu`   |
| macOS Apple Silicon | `cli-github-aarch64-apple-darwin`        |
| macOS Intel         | `cli-github-x86_64-apple-darwin`         |
| Windows x86_64      | `cli-github-x86_64-pc-windows-msvc.exe`  |
| Windows ARM64       | `cli-github-aarch64-pc-windows-msvc.exe` |

## Desktop apps (macOS, Apple Silicon)

Desktop apps — repositories, pull requests, Actions, Wrapped, and the
following directory. Token is entered on first run and kept locally. The two
flavors coexist as separate `GitHub Companion` and `GitHub Companion (Tauri)`
apps.

| App              | Platform    | Asset                                    |
| ---------------- | ----------- | ---------------------------------------- |
| Native Rust/Rune | macOS arm64 | `github-companion-macos-arm64.dmg`       |
| Tauri            | macOS arm64 | `github-companion-tauri-macos-arm64.dmg` |

Install from the repo:

```bash
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash -s -- --desktop-rune
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash -s -- --desktop-tauri
```
