---
title: GitHub API usage
order: 21
---

# GitHub API usage

All three components talk to `api.github.com` directly — there is no proxy or
backend.

## Authentication

| Consumer     | Token source                                              |
| ------------ | --------------------------------------------------------- |
| `github` CLI | `GITHUB_TOKEN` → `GH_TOKEN` → `gh auth token`             |
| Browser apps | PAT entered once, stored in `localStorage`                |
| Extension    | None — the CI badge reads public Actions data anonymously |

## Scopes

- **Public data** (public repos, PRs, profiles, following lists) works with any
  valid token — a fine-grained PAT with no repository permissions is enough for
  read-only use.
- **Private repos / PRs** need `repo` scope on a classic PAT, or the equivalent
  repository permissions on a fine-grained PAT.
- The extension's repo-page enhancements call the Actions runs API, which is
  public for public repos.

## Endpoints used

- `GET /users/{user}/following` (+ per-profile fetches for names and
  descriptions) — the Following app and `get-following.py`
- `GET /users/{user}/repos`, `/user/repos` — Dashboard, `github repos`
- `GET /repos/{owner}/{repo}/pulls` — Dashboard pulls, `github pulls`
- `PUT /repos/{owner}/{repo}/pulls/{n}/merge` — `github merge`, dashboard
- `GET /repos/{owner}/{repo}/actions/runs` — extension CI badge and pills
- GraphQL — used by `github-core` for queries that are cheaper as a single graph
  (repo + PR + status rollups)

## Rate limits and caching

- Authenticated REST: 5,000 requests/hour per token; unauthenticated: 60/hour.
- The extension caches CI badge results for 5 minutes in `storage.local`.
- `get-following.py` paginates `/following` (30/page) and fetches each profile
  once — ~460 requests for a few hundred follows, well inside the authenticated
  limit.

> [!WARNING] GitHub returns `[]` — not an error — for `/user/following` when the
> request is unauthenticated. If the Following app is empty, check that a token
> is stored.
