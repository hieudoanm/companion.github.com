# github-cli

The `github` CLI for GitHub Companion — dashboard TUI with `repos`, `pulls`,
`merge`, `docs`, `languages` subcommands. Token from `GITHUB_TOKEN`/`GH_TOKEN`
or `gh auth token`. Thin clap layer over the GitHub API client.

## Purpose

Command-line interface for the GitHub Companion project, providing terminal
access to GitHub repositories, pull requests, and related data.

## Commands

```bash
cargo run -p github-cli -- --help
cargo test -p github-cli
cargo clippy -p github-cli --all-targets -- -D warnings
cargo fmt -p github-cli -- --check
```

See [`AGENTS.md`](AGENTS.md) for the full implementation contract.
