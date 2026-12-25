use super::*;

fn parse(expr: &str) -> Schedule {
    Schedule::parse(expr).unwrap()
}

fn ts(year: i64, month: u32, day: u32, hour: u32, minute: u32) -> i64 {
    days_from_civil(year, month, day) * 86_400 + i64::from(hour) * 3600 + i64::from(minute) * 60
}

#[test]
fn rejects_wrong_field_count() {
    let error = Schedule::parse("* * * *").unwrap_err();
    assert!(error.message.contains("expected 5 fields"));
    assert!(Schedule::parse("* * * * * *").is_err());
}

#[test]
fn rejects_names_and_shorthand() {
    let error = Schedule::parse("0 9 * * MON").unwrap_err();
    assert!(error.message.contains("no month or weekday names"));
    assert!(Schedule::parse("@daily").is_err());
    assert!(Schedule::parse("0 9 * JAN *").is_err());
}

#[test]
fn rejects_out_of_range_and_bad_steps() {
    assert!(Schedule::parse("60 * * * *").is_err());
    assert!(Schedule::parse("* 24 * * *").is_err());
    assert!(Schedule::parse("* * 0 * *").is_err());
    assert!(Schedule::parse("* * * 13 *").is_err());
    assert!(Schedule::parse("* * * * 7").is_err());
    assert!(Schedule::parse("*/0 * * * *").is_err());
    assert!(Schedule::parse("9-1 * * * *").is_err());
    assert!(Schedule::parse("* * * *").is_err());
}

#[test]
fn parses_steps_lists_and_ranges() {
    let schedule = parse("*/15 9-17/2 1,15 1-6 0-3");
    assert!(schedule.minute.contains(0));
    assert!(schedule.minute.contains(45));
    assert!(!schedule.minute.contains(5));
    assert!(schedule.hour.contains(9));
    assert!(schedule.hour.contains(17));
    assert!(!schedule.hour.contains(10));
    assert!(schedule.day_of_month.contains(15));
    assert!(schedule.month.contains(6));
    assert!(!schedule.month.contains(7));
    assert!(schedule.day_of_week.contains(0));
    assert!(!schedule.day_of_week.contains(4));
}

#[test]
fn slash_after_value_means_through_max() {
    let schedule = parse("5/15 * * * *");
    assert!(schedule.minute.contains(5));
    assert!(schedule.minute.contains(20));
    assert!(schedule.minute.contains(50));
    assert!(!schedule.minute.contains(0));
    assert!(!schedule.minute.contains(55));
}

#[test]
fn calendar_algorithms_roundtrip() {
    for (year, month, day) in [
        (1970, 1, 1),
        (2000, 2, 29),
        (2026, 12, 25),
        (2100, 3, 1),
        (1900, 3, 1),
    ] {
        let days = days_from_civil(year, month, day);
        assert_eq!(civil_from_days(days), (year, month, day));
    }
    assert_eq!(weekday_from_days(0), 4); // 1970-01-01 was a Thursday
    assert_eq!(weekday_from_days(days_from_civil(2026, 12, 25)), 5); // Friday
}

#[test]
fn civil_math_matches_known_leap_rules() {
    // 2000 was a leap year, 2100 is not.
    assert_eq!(
        civil_from_days(days_from_civil(2000, 2, 29) + 1),
        (2000, 3, 1)
    );
    assert_eq!(
        civil_from_days(days_from_civil(2100, 2, 28) + 1),
        (2100, 3, 1)
    );
}

#[test]
fn describes_common_schedules() {
    assert_eq!(parse("* * * * *").describe(), "Every minute.");
    assert_eq!(parse("*/5 * * * *").describe(), "Every 5 minutes.");
    assert_eq!(parse("0 9 * * *").describe(), "At 09:00.");
    assert_eq!(parse("30 14 * * *").describe(), "At 14:30.");
    assert_eq!(parse("0 9 * * 1").describe(), "At 09:00 on Monday.");
    assert_eq!(
        parse("0 9 * * 1-5").describe(),
        "At 09:00 on Monday through Friday."
    );
    assert_eq!(
        parse("0 9 * * 1,3,5").describe(),
        "At 09:00 on Monday, Wednesday and Friday."
    );
    assert_eq!(
        parse("0 0 1 * *").describe(),
        "At 00:00 on day 1 of the month."
    );
    assert_eq!(
        parse("0 0 1 1 *").describe(),
        "At 00:00 on day 1 of the month in January."
    );
    assert_eq!(
        parse("5 * * * *").describe(),
        "At minute 5 past every hour."
    );
}

#[test]
fn next_occurrences_are_strictly_after_now() {
    let schedule = parse("0 9 * * *");
    let now = ts(2026, 12, 25, 9, 0);
    let next = schedule.next_after(now, 2);
    assert_eq!(next[0], ts(2026, 12, 26, 9, 0));
    assert_eq!(next[1], ts(2026, 12, 27, 9, 0));
}

#[test]
fn next_occurrences_across_midnight_and_month() {
    let schedule = parse("30 23 * * *");
    let now = ts(2026, 12, 31, 23, 15);
    let next = schedule.next_after(now, 2);
    assert_eq!(next[0], ts(2026, 12, 31, 23, 30));
    assert_eq!(next[1], ts(2027, 1, 1, 23, 30));
}

#[test]
fn next_occurrences_respect_steps_and_weekdays() {
    let schedule = parse("*/30 9-10 * * 5"); // Fridays only
    let friday = ts(2026, 12, 25, 8, 50);
    let next = schedule.next_after(friday, 4);
    assert_eq!(next[0], ts(2026, 12, 25, 9, 0));
    assert_eq!(next[1], ts(2026, 12, 25, 9, 30));
    assert_eq!(next[2], ts(2026, 12, 25, 10, 0));
    assert_eq!(next[3], ts(2026, 12, 25, 10, 30));
    // After the window, the following Friday is a week later.
    let late = ts(2026, 12, 25, 10, 45);
    assert_eq!(schedule.next_after(late, 1)[0], ts(2027, 1, 1, 9, 0));
}

#[test]
fn dom_dow_union_semantics() {
    // Both restricted: matches when either matches (POSIX/GitHub rule).
    let schedule = parse("0 0 1 * 1");
    // 2026-06-01 is a Monday and day 1 — matches either way.
    assert!(schedule.matches(ts(2026, 6, 1, 0, 0)));
    // 2026-06-08 is a Monday but not day 1 — still matches via weekday.
    assert!(schedule.matches(ts(2026, 6, 8, 0, 0)));
    // 2026-07-01 is day 1 but a Wednesday — matches via day-of-month.
    assert_eq!(weekday_from_days(days_from_civil(2026, 7, 1)), 3);
    assert!(schedule.matches(ts(2026, 7, 1, 0, 0)));
    // 2026-06-03 is neither.
    assert!(!schedule.matches(ts(2026, 6, 3, 0, 0)));
}

#[test]
fn feb_29_is_found_across_years() {
    let schedule = parse("0 12 29 2 *");
    let next = schedule.next_after(ts(2026, 3, 1, 0, 0), 1);
    assert_eq!(next[0], ts(2028, 2, 29, 12, 0));
}

#[test]
fn impossible_dates_return_nothing() {
    let schedule = parse("0 0 31 2 *");
    assert!(schedule.next_after(ts(2026, 1, 1, 0, 0), 1).is_empty());
}

#[test]
fn formats_unix_utc() {
    assert_eq!(
        format_unix_utc(ts(2026, 12, 25, 9, 5)),
        "Fri 2026-12-25 09:05 UTC"
    );
}

#[test]
fn github_actions_notes_are_present() {
    assert!(GITHUB_ACTIONS_NOTES.iter().any(|note| note.contains("UTC")));
    assert!(
        GITHUB_ACTIONS_NOTES
            .iter()
            .any(|note| note.contains("5 minutes"))
    );
}
