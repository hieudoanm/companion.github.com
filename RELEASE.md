# GitHub Companion — release notes

<p align="center">
  <img src="https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/assets/demo/gif/desktop.gif" width="900" alt="Animated tour of the GitHub Companion desktop dashboard, pull requests, issues, actions, and artifacts" />
</p>

## Highlights

- **Browser extension** — opens GitHub links in a new tab when they are clicked
  from external sites, while navigation on github.com itself stays in the same
  tab. Repository pages also gain an owner-repositories link and a live CI
  badge; profile repository lists gain per-repo CI pills.
- **Desktop apps** — local-first dashboards for repositories, pull requests,
  issues, Actions, workflow artifacts, releases, GitHub Wrapped, and a
  categorized following directory.
- **CLI** — terminal dashboard plus repository, pull request, merge, cron,
  documentation, and language-bar utilities.

## Browser extension

**New tab links**

- Intercepts plain left-clicks on `github.com`, `gist.github.com`,
  `*.githubusercontent.com`, `*.githubassets.com`, and `*.githubcopilot.com`
  links from external sites.
- On GitHub pages, internal navigation stays in the same tab.
- Ctrl/Cmd/Shift/Alt-click keeps the browser's native behaviour.
- Links already targeting `_blank` are left alone.
- Enable/disable toggle in the in-page floating widget (persisted via
  `storage.sync`). The widget appears only on `github.com`, `github.io`, and
  `githubusercontent.com` tabs, including subdomains.

**Repository tools**

- Adds an owner-repositories link and live CI status badge next to the
  Public/Private badge on repository pages.
- Adds per-repo CI pills on profile repository lists, using a local cache to
  avoid repeated API calls.
- Uses only Web Extension APIs — no remote code, analytics, or telemetry.

<p align="center">
  <img src="https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/assets/demo/png/terminal.png" width="800" alt="Terminal demo showing the GitHub Companion extension install script and new-tab behavior" />
</p>

### Browser downloads

| Browser                              | Package(s)                                           |
| ------------------------------------ | ---------------------------------------------------- |
| Chrome / Edge / Chromium (MV3)       | `github-companion-v3.zip`, `github-companion-v3.crx` |
| Firefox ≥ 109 (MV3)                  | `github-companion-v3.xpi`, `github-companion-v3.zip` |
| Legacy Firefox / WebExtensions (MV2) | `github-companion-v2.xpi`, `github-companion-v2.zip` |
| Legacy Chromium (MV2)                | `github-companion-v2.zip`, `github-companion-v2.crx` |
| Safari on macOS                      | `github-companion-safari.zip`                        |

Or install straight from the repo (Chrome/Edge MV3 by default):

```bash
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash
```

Other extension install modes:

```bash
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash -s -- --firefox
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash -s -- --legacy
```

## CLI (`github`)

Interactive dashboard TUI for repositories and open pull requests, plus:

- `repos` — list repositories with stars, forks, issues, PRs, and CI state
- `pulls` — list open pull requests across your repositories
- `merge` — squash-merge a pull request
- `cron` — explain POSIX cron expressions using GitHub Actions conventions
- `docs` — generate LICENSE, `.gitignore`, or `CODE_OF_CONDUCT.md`
- `languages` — generate a repository language-usage SVG bar

Token resolution uses `GITHUB_TOKEN`/`GH_TOKEN` or `gh auth token`.

| Platform            | Asset                                    |
| ------------------- | ---------------------------------------- |
| Linux x86_64        | `cli-github-x86_64-unknown-linux-gnu`    |
| Linux ARM64         | `cli-github-aarch64-unknown-linux-gnu`   |
| macOS Apple Silicon | `cli-github-aarch64-apple-darwin`        |
| macOS Intel         | `cli-github-x86_64-apple-darwin`         |
| Windows x86_64      | `cli-github-x86_64-pc-windows-msvc.exe`  |
| Windows ARM64       | `cli-github-aarch64-pc-windows-msvc.exe` |

## Desktop apps (macOS, Apple Silicon)

Desktop apps — repositories, pull requests, issues, Actions, artifacts,
releases, Wrapped, and the following directory. Token is entered on first run
and kept locally. The two flavors coexist as separate `GitHub Companion` and
`GitHub Companion (Tauri)` apps.

- Repository, pull request, issue, Actions, artifact, and release lists include
  local search filters.
- Artifacts show active/expired state, retention time, size, branch, and source
  workflow run; deletion requires an inline confirmation and is permanent.
- Releases show draft/prerelease/stable state, tag target, asset count/size, and
  download counts; deletion requires an inline confirmation and does not delete
  the underlying Git tag.

| App              | Platform    | DMG                                      | Checksum                                        |
| ---------------- | ----------- | ---------------------------------------- | ----------------------------------------------- |
| Native Rust/Rune | macOS arm64 | `github-companion-macos-arm64.dmg`       | `github-companion-macos-arm64.dmg.sha256`       |
| Tauri            | macOS arm64 | `github-companion-tauri-macos-arm64.dmg` | `github-companion-tauri-macos-arm64.dmg.sha256` |

Install from the repo:

```bash
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash -s -- --desktop-rune
curl -fsSL https://raw.githubusercontent.com/hieudoanm/companion.github.com/master/scripts/install.sh | bash -s -- --desktop-tauri
```
