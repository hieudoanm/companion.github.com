# AGENTS.md — crates/github-cron

Zero-dependency POSIX cron library matching GitHub Actions `on.schedule`
conventions. Consumed by `github-cli` (`github cron` subcommand) and the
standalone Rune desktop crate via path dependency — the desktop app is outside
the root workspace, so this crate must never grow dependencies that would bloat
it.

## Contract

- **No dependencies, ever.** Calendar math (`days_from_civil`,
  `civil_from_days`, `weekday_from_days` — Howard Hinnant's algorithms) is
  implemented by hand in UTC. Do not add chrono/time/serde.
- Exactly five fields: minute (0–59), hour (0–23), day-of-month (1–31),
  month (1–12), day-of-week (0–6, 0 = Sunday). Reject names, `@daily`-style
  shorthand, seconds/year fields, inverted ranges, zero steps, and out-of-range
  values with actionable error messages.
- Operators: `*` any, `,` list, `-` range, `/` step. `N/S` means every `S`
  starting at `N` through the field maximum.
- POSIX day semantics: when **both** day-of-month and day-of-week are
  restricted, a date matches when **either** matches. `*/n` counts as
  restricted; a literal `*` does not.
- `next_after(now, count)` returns fire times strictly after `now`, minute
  precision, searching up to 9 years ahead (spans the longest possible
  leap-year gap). Iteration must skip non-matching days/hours rather than
  scanning minute-by-minute.
- `describe()` is crontab.guru-style English, single sentence with trailing
  period. Keep tests in `src/tests.rs` exhaustive for every phrasing branch —
  descriptions are user-facing output in both CLI and desktop UI.
- `GITHUB_ACTIONS_NOTES` is shown in the desktop UI; keep it accurate against
  current GitHub documentation (UTC evaluation, 5-minute minimum interval).

## Validation

`cargo fmt -p github-cron -- --check`,
`cargo clippy -p github-cron --all-targets -- -D warnings`, and
`cargo test -p github-cron` must pass. Calendar or matching changes need new
roundtrip/edge tests (leap years, year/month boundaries, impossible dates like
February 31).
