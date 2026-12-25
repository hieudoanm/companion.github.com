# github-cron

Zero-dependency POSIX cron library matching GitHub Actions `on.schedule`
conventions — parsing, crontab.guru-style English descriptions, and next-run
computation in UTC. Shared by the `github` CLI (`github cron`) and the native
Rune desktop app (Cron view).

## Purpose

- Parse five-field cron expressions: `minute hour day-of-month month day-of-week`
- Validate strictly against GitHub Actions conventions: numeric values only
  (no month/weekday names, no `@daily` shorthand, no seconds or year fields),
  operators `*` `,` `-` `/`, day-of-week 0–6 with 0 = Sunday
- Describe schedules in plain English (`"At 09:00 on Monday through Friday."`)
- Compute upcoming fire times as unix timestamps; all arithmetic is manual UTC
  calendar math, so the crate stays dependency-free and embeds anywhere

## Usage

```rust
let schedule = github_cron::Schedule::parse("*/15 9-17 * * 1-5")?;
assert_eq!(
    schedule.describe(),
    "Every 15 minutes past every hour from 9 through 17 on Monday through Friday."
);
for unix in schedule.next_after(now_unix, 5) {
    println!("{}", github_cron::format_unix_utc(unix));
}
```

## Commands

```bash
cargo test -p github-cron
cargo clippy -p github-cron --all-targets -- -D warnings
cargo fmt -p github-cron -- --check
```

See [`AGENTS.md`](AGENTS.md) for the full implementation contract.
