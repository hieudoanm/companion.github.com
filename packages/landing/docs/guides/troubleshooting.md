---
title: Troubleshooting
order: 17
---

# Troubleshooting

## The extension doesn't intercept links

- Confirm the extension is enabled — click its toolbar icon and check the
  toggle. The setting lives in `storage.sync` and defaults to on.
- Links **on github.com itself** navigate normally by design; interception only
  applies to links on other sites.
- Reload the tab after installing — content scripts attach at page load.

## The CI badge is missing or stale

- The badge only appears on `github.com/<owner>/<repo>` pages and queries the
  Actions runs API. Repos without Actions workflows show no badge.
- Results are cached for 5 minutes in `storage.local` — wait or reload after
  pushing a new commit.

## Apps show a token error

- The token must be a GitHub personal access token that `api.github.com`
  accepts. Classic PATs need at least read access; fine-grained PATs need
  **Contents: read** (and **Pull requests: read** for the dashboard).
- Tokens are stored in `localStorage` per origin — a token saved on the dev
  server (`localhost`) does not carry over to the deployed site.
- Use **Reset token** in the dashboard header to clear a bad token.

## `github` CLI fails with an auth error

The CLI resolves a token from `GITHUB_TOKEN`, then `GH_TOKEN`, then
`gh auth token`. Check `echo $GITHUB_TOKEN` (or your shell profile) and run
`gh auth status` if you rely on the fallback.

## Rate limits

Authenticated requests get 5,000/hour. The apps make several calls per page
load, so heavy browsing of the dashboard can hit the limit — wait for the
`X-RateLimit-Reset` time or use a token with a higher limit.
