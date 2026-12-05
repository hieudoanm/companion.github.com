---
title: Browser apps
order: 16
---

# Browser apps

Three apps live under `/apps/`. They run entirely in the browser — data is
fetched client-side from `api.github.com` and the token is stored only in
`localStorage`.

## Wrapped

[/apps/wrapped/](https://hieudoanm.github.io/companion.github.com/apps/wrapped/)
— a year-in-review of your GitHub activity. Computed locally from the GitHub
API; nothing is sent anywhere else.

## Dashboard

[/apps/dashboard/](https://hieudoanm.github.io/companion.github.com/apps/dashboard/)
— your repositories with stars, forks, issues, and CI status.
[/apps/dashboard/pulls/](https://hieudoanm.github.io/companion.github.com/apps/dashboard/pulls/)
lists open pull requests across your repos.

Both are behind a token gate: the first visit asks for a GitHub personal access
token, validates it against the API, and stores it in `localStorage`. Use
**Reset token** in the dashboard header to replace or forget it.

## My Following

[/apps/following/](https://hieudoanm.github.io/companion.github.com/apps/following/)
— the accounts and organizations you follow, grouped into searchable sections.
Orgs are categorized at build time via `scripts/get-following.py` +
`src/data/following-categories.json`; users are labeled **Personal**
automatically.

> [!NOTE] GitHub returns an empty list for `/user/following` on unauthenticated
> requests, so a token is required for this app to show anything.

## Regenerating the following data

```sh
cd packages/landing
python3 scripts/get-following.py            # defaults to hieudoanm
python3 scripts/get-following.py someuser   # any account
```

The script needs `GITHUB_TOKEN`, `GH_TOKEN`, or an authenticated `gh` CLI. It
writes `src/data/following.{json,csv}` and merges categories from
`src/data/following-categories.json` — edit that file by hand to recategorize;
the script never overwrites it.
