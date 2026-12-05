---
title: CLI reference
order: 15
---

# CLI reference

`github` is the CLI binary from `crates/github-cli`. It talks to the GitHub API
through `github-core` (REST + GraphQL) and resolves a token in this order:

1. `GITHUB_TOKEN`
2. `GH_TOKEN`
3. `gh auth token` (if the [GitHub CLI](https://cli.github.com/) is installed
   and authenticated)

## Commands

| Command                                  | Description                                        |
| ---------------------------------------- | -------------------------------------------------- |
| `github dashboard`                       | Interactive TUI: repos + open PRs, squash-merge    |
| `github repos`                           | List your repos: stars, forks, issues, PRs, CI     |
| `github pulls`                           | List open PRs across your repos                    |
| `github merge OWNER/REPO NUMBER`         | Squash-merge a pull request                        |
| `github docs [--kind KIND]`              | Generate LICENSE / .gitignore / CODE_OF_CONDUCT.md |
| `github languages [OWNER/REPO] [-o OUT]` | Generate a languages-usage SVG bar                 |

`docs --kind` accepts `license`, `gitignore`, or `code-of-conduct`; without
`--kind` an interactive picker is shown.

`languages` defaults `OWNER/REPO` to the current git repo's GitHub remote and
`-o` to `github-languages.svg`.

## Examples

```sh
# Interactive dashboard
github dashboard

# Merge PR #42 in hieudoanm/linguae
github merge hieudoanm/linguae 42

# Generate a .gitignore non-interactively
github docs --kind gitignore

# Languages bar for the repo you're standing in
github languages
```
