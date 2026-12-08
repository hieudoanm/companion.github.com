# github-core

Core library for GitHub Companion — GitHub API client types, repository and
pull request models, and shared logic used by the `github` CLI and browser
extension. Pure library — no I/O beyond HTTP client calls.

## Purpose

`github-core` provides the shared foundation for GitHub Companion tooling:

- GitHub API client types and request/response models
- Repository, pull request, and issue data models
- Shared logic consumed by the `github` CLI and extension code

## Commands

```bash
cargo test -p github-core
cargo clippy -p github-core --all-targets -- -D warnings
cargo fmt -p github-core -- --check
```

See [`AGENTS.md`](AGENTS.md) for the full implementation contract.
