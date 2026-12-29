# GitHub Companion (Rune)

Native Rust desktop implementation of GitHub Companion using Rune and rune-kit.
It mirrors the Tauri app's main surfaces without a webview:

- repository dashboard with CI status
- open pull requests and squash-merge actions
- open issues and close-as-completed/not-planned actions
- active GitHub Actions runs and runner labels
- workflow artifact retention and deletion
- release asset metadata and deletion
- cron schedule explainer (crontab.guru-style, GitHub Actions conventions)
- GitHub Wrapped statistics, heatmap, highlights, languages, and story cards
- categorized following directory

## Run

```sh
cargo run
```

Set `GITHUB_TOKEN` or `GH_TOKEN` before launch to skip manual token entry.
Otherwise paste a token in the app. Tokens are used only for direct requests to
`api.github.com` and are not persisted by this app.

## Validate

```sh
cargo fmt -- --check
cargo clippy --all-targets -- -D warnings
cargo test
```

## macOS app bundle

```sh
./scripts/package-app.sh [aarch64-apple-darwin|x86_64-apple-darwin]
./scripts/install-local.sh
```

`package-app.sh` requires `rsvg-convert` and macOS `iconutil`/codesign tools.
`github-companion-macos-arm64.dmg` plus its `.sha256` sidecar.
