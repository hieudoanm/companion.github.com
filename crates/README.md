# crates/ — companion.github.com Rust workspace

The Rust workspace behind the GitHub companion — shared API/logic consumed by
the CLI, cron worker and desktop clients.

Members of the root Cargo workspace. Clients (CLI, desktop, extensions, landing)
never reimplement shared logic — they consume these crates.

| Crate                         | Kind              | Purpose                                                                                                |
| ----------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------ |
| [`github-cli`](github-cli/)   | binary (`github`) | github.com companion CLI — dashboard TUI and repo generators                                           |
| [`github-core`](github-core/) | library           | GitHub API client, models and generators shared by github-cli                                          |
| [`github-cron`](github-cron/) | library           | POSIX cron parsing, English descriptions, and next-run computation matching GitHub Actions conventions |

## Layering

```
github-cli ──▶ github-core
```

`github-core` owns the shared logic; consumers stay thin shells over it.

## Commands

```bash
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo fmt --all -- --check
cargo run -p github-cli     # run the CLI
```

The Rune desktop app under `packages/apps/desktop/rune` is deliberately
**excluded** from this workspace — it pins the Rune framework by git revision
and carries its own lockfile.
