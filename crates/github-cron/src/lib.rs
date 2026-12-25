//! POSIX cron parsing, English descriptions, and next-run computation matching
//! GitHub Actions `on.schedule` conventions:
//!
//! - exactly five fields: minute, hour, day-of-month, month, day-of-week
//! - numeric values with `*`, `,` (lists), `-` (ranges), `/` (steps); no names,
//!   no seconds/year fields, no `@daily`-style shorthand
//! - day-of-week is 0–6 with 0 = Sunday
//! - when both day-of-month and day-of-week are restricted, a date matches when
//!   **either** matches (POSIX rule)
//! - all times are UTC; GitHub runs scheduled workflows at most every 5 minutes

use std::fmt;

pub const MONTH_NAMES: [&str; 12] = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];
pub const WEEKDAY_NAMES: [&str; 7] = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
];
pub const WEEKDAY_SHORT: [&str; 7] = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/// GitHub Actions–specific guidance shown next to a schedule.
pub const GITHUB_ACTIONS_NOTES: [&str; 3] = [
    "GitHub Actions evaluates schedule expressions in UTC.",
    "The shortest supported interval is once every 5 minutes.",
    "Workflow syntax: on.schedule[].cron — five numeric POSIX fields.",
];

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ParseError {
    pub message: String,
}

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for ParseError {}

fn err(message: impl Into<String>) -> ParseError {
    ParseError {
        message: message.into(),
    }
}

/// One comma-separated part of a field, e.g. `*`, `*/5`, `3`, `1-5`, `9-17/2`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Part {
    start: u32,
    end: u32,
    step: u32,
    /// The part was written as `*` or `*/n` (covers the field's full range).
    star: bool,
}

/// A parsed cron field: the expanded value set plus structural information for
/// English descriptions.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Field {
    mask: u64,
    parts: Vec<Part>,
    star: bool,
    min: u32,
    max: u32,
}

impl Field {
    fn parse(input: &str, min: u32, max: u32, name: &str) -> Result<Self, ParseError> {
        if input.is_empty() {
            return Err(err(format!("the {name} field is empty")));
        }
        let mut mask = 0u64;
        let mut parts = Vec::new();
        for piece in input.split(',') {
            if piece.is_empty() {
                return Err(err(format!("the {name} field has an empty list item")));
            }
            let part = parse_part(piece, min, max, name)?;
            for value in part.start..=part.end {
                if value % part.step == part.start % part.step && value >= part.start {
                    mask |= 1u64 << value;
                }
            }
            parts.push(part);
        }
        Ok(Self {
            mask,
            parts,
            star: input == "*",
            min,
            max,
        })
    }

    pub fn contains(&self, value: u32) -> bool {
        value <= 63 && self.mask & (1u64 << value) != 0
    }

    /// Whether the field is unrestricted (exactly `*`).
    pub fn is_star(&self) -> bool {
        self.star
    }

    /// Expanded, sorted, de-duplicated matching values.
    pub fn values(&self) -> Vec<u32> {
        (self.min..=self.max)
            .filter(|v| self.contains(*v))
            .collect()
    }

    /// The single matching value, when the field matches exactly one.
    pub fn single(&self) -> Option<u32> {
        let values = self.values();
        (values.len() == 1).then_some(values[0])
    }

    fn is_full_step(&self) -> Option<u32> {
        if self.parts.len() == 1 && self.parts[0].star && self.parts[0].step > 1 {
            Some(self.parts[0].step)
        } else {
            None
        }
    }

    fn shape(&self) -> Shape {
        if self.star {
            return Shape::Every;
        }
        if let Some(step) = self.is_full_step() {
            return Shape::StepAll(step);
        }
        if self.parts.len() == 1 {
            let part = self.parts[0];
            if part.start == part.end && part.step == 1 {
                return Shape::Single(part.start);
            }
            if part.step == 1 {
                return Shape::Range(part.start, part.end);
            }
            return Shape::RangeStep(part.start, part.end, part.step);
        }
        if let Some(single) = self.single() {
            return Shape::Single(single);
        }
        Shape::Values(self.values())
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
enum Shape {
    Every,
    StepAll(u32),
    Single(u32),
    Range(u32, u32),
    RangeStep(u32, u32, u32),
    Values(Vec<u32>),
}

fn parse_part(piece: &str, min: u32, max: u32, name: &str) -> Result<Part, ParseError> {
    let (base, step) = match piece.split_once('/') {
        Some((base, step)) => {
            let step: u32 = step
                .parse()
                .map_err(|_| err(format!("invalid step '{step}' in the {name} field")))?;
            if step == 0 {
                return Err(err(format!("step must be at least 1 in the {name} field")));
            }
            (base, step)
        }
        None => (piece, 1),
    };
    if base == "*" {
        return Ok(Part {
            start: min,
            end: max,
            step,
            star: true,
        });
    }
    let (start, end) = match base.split_once('-') {
        Some((low, high)) => {
            let low = parse_number(low, min, max, name)?;
            let high = parse_number(high, min, max, name)?;
            if low > high {
                return Err(err(format!(
                    "range {low}-{high} in the {name} field is inverted"
                )));
            }
            (low, high)
        }
        None => {
            let value = parse_number(base, min, max, name)?;
            if piece.contains('/') {
                // `5/10` means every 10 starting at 5 through the field maximum.
                (value, max)
            } else {
                (value, value)
            }
        }
    };
    Ok(Part {
        start,
        end,
        step,
        star: false,
    })
}

fn parse_number(text: &str, min: u32, max: u32, name: &str) -> Result<u32, ParseError> {
    if !text.bytes().all(|b| b.is_ascii_digit()) || text.is_empty() {
        return Err(err(format!(
            "'{text}' in the {name} field is not a number — GitHub Actions uses numeric POSIX cron (no month or weekday names)"
        )));
    }
    let value: u32 = text
        .parse()
        .map_err(|_| err(format!("invalid number '{text}' in the {name} field")))?;
    if value < min || value > max {
        return Err(err(format!(
            "value {value} in the {name} field is out of range {min}–{max}"
        )));
    }
    Ok(value)
}

/// A fully parsed five-field cron schedule.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Schedule {
    pub minute: Field,
    pub hour: Field,
    pub day_of_month: Field,
    pub month: Field,
    pub day_of_week: Field,
}

impl Schedule {
    pub fn parse(expression: &str) -> Result<Self, ParseError> {
        let fields: Vec<&str> = expression.split_whitespace().collect();
        if fields.len() != 5 {
            return Err(err(format!(
                "expected 5 fields (minute hour day-of-month month day-of-week) but found {}",
                fields.len()
            )));
        }
        Ok(Self {
            minute: Field::parse(fields[0], 0, 59, "minute")?,
            hour: Field::parse(fields[1], 0, 23, "hour")?,
            day_of_month: Field::parse(fields[2], 1, 31, "day-of-month")?,
            month: Field::parse(fields[3], 1, 12, "month")?,
            day_of_week: Field::parse(fields[4], 0, 6, "day-of-week")?,
        })
    }

    /// POSIX rule: when both day-of-month and day-of-week are restricted,
    /// either one may match.
    fn date_matches(&self, month: u32, day: u32, weekday: u32) -> bool {
        if !self.month.contains(month) {
            return false;
        }
        let dom_star = self.day_of_month.star;
        let dow_star = self.day_of_week.star;
        let dom = self.day_of_month.contains(day);
        let dow = self.day_of_week.contains(weekday);
        match (dom_star, dow_star) {
            (true, true) => true,
            (true, false) => dow,
            (false, true) => dom,
            (false, false) => dom || dow,
        }
    }

    /// Whether the schedule fires at the given minute-precision unix timestamp.
    pub fn matches(&self, unix: i64) -> bool {
        let (yearless, _) = split_unix(unix);
        let DateTime {
            month,
            day,
            hour,
            minute,
            weekday,
            ..
        } = yearless;
        self.date_matches(month, day, weekday)
            && self.hour.contains(hour)
            && self.minute.contains(minute)
    }

    /// The next `count` fire times strictly after `now_unix` (seconds), as unix
    /// timestamps at minute precision. Searches up to 9 years ahead
    /// (enough to span the longest possible leap-year gap).
    pub fn next_after(&self, now_unix: i64, count: usize) -> Vec<i64> {
        let mut out = Vec::with_capacity(count);
        let mut t = (now_unix.div_euclid(60) + 1) * 60;
        let limit = t + 9 * 366 * 86_400;
        while t < limit && out.len() < count {
            let days = t.div_euclid(86_400);
            let (date, _) = split_unix(t);
            if !self.date_matches(date.month, date.day, date.weekday) {
                t = (days + 1) * 86_400;
                continue;
            }
            if !self.hour.contains(date.hour) {
                t = days * 86_400 + (i64::from(date.hour) + 1) * 3600;
                continue;
            }
            if self.minute.contains(date.minute) {
                out.push(t);
            }
            t += 60;
        }
        out
    }

    /// Human-readable English description, crontab.guru style.
    pub fn describe(&self) -> String {
        let mut sentence = describe_time(&self.minute, &self.hour);
        for part in [
            describe_day_of_month(&self.day_of_month),
            describe_month(&self.month),
            describe_day_of_week(&self.day_of_week),
        ]
        .into_iter()
        .flatten()
        {
            sentence.push(' ');
            sentence.push_str(&part);
        }
        let mut chars = sentence.chars();
        let mut text = match chars.next() {
            Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
            None => sentence,
        };
        text.push('.');
        text
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct DateTime {
    pub year: i64,
    pub month: u32,
    pub day: u32,
    pub hour: u32,
    pub minute: u32,
    pub second: u32,
    /// 0 = Sunday.
    pub weekday: u32,
}

/// Days from civil date (Howard Hinnant's algorithm), epoch = 1970-01-01.
pub fn days_from_civil(year: i64, month: u32, day: u32) -> i64 {
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    // March-first month index: Mar=0 … Dec=9, Jan=10, Feb=11.
    let mp = (i64::from(month) + 9).rem_euclid(12);
    let doy = (153 * mp + 2) / 5 + i64::from(day) - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

/// Civil date from days since epoch.
pub fn civil_from_days(z: i64) -> (i64, u32, u32) {
    let z = z + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (if m <= 2 { y + 1 } else { y }, m as u32, d as u32)
}

/// 0 = Sunday; the unix epoch (1970-01-01) was a Thursday.
pub fn weekday_from_days(days: i64) -> u32 {
    (days + 4).rem_euclid(7) as u32
}

fn split_unix(unix: i64) -> (DateTime, i64) {
    let days = unix.div_euclid(86_400);
    let secs = unix.rem_euclid(86_400);
    let (year, month, day) = civil_from_days(days);
    (
        DateTime {
            year,
            month,
            day,
            hour: (secs / 3600) as u32,
            minute: ((secs % 3600) / 60) as u32,
            second: (secs % 60) as u32,
            weekday: weekday_from_days(days),
        },
        days,
    )
}

/// Split a unix timestamp into UTC civil components.
pub fn datetime_utc(unix: i64) -> DateTime {
    split_unix(unix).0
}

/// Format a unix timestamp as `Thu 2026-12-25 09:00 UTC`.
pub fn format_unix_utc(unix: i64) -> String {
    let dt = datetime_utc(unix);
    format!(
        "{} {:04}-{:02}-{:02} {:02}:{:02} UTC",
        WEEKDAY_SHORT[dt.weekday as usize], dt.year, dt.month, dt.day, dt.hour, dt.minute
    )
}

fn join_words(items: &[String]) -> String {
    match items.len() {
        0 => String::new(),
        1 => items[0].clone(),
        2 => format!("{} and {}", items[0], items[1]),
        _ => {
            let (last, rest) = items.split_last().unwrap();
            format!("{} and {last}", rest.join(", "))
        }
    }
}

fn value_words(values: &[u32], names: Option<&[&str]>) -> String {
    let items: Vec<String> = values
        .iter()
        .map(|v| match names {
            Some(list) => list[*v as usize].to_string(),
            None => v.to_string(),
        })
        .collect();
    join_words(&items)
}

fn describe_time(minute: &Field, hour: &Field) -> String {
    if let (Some(m), Some(h)) = (minute.single(), hour.single())
        && minute.parts.len() == 1
        && hour.parts.len() == 1
    {
        return format!("at {h:02}:{m:02}");
    }
    let minute_text = match minute.shape() {
        Shape::Every | Shape::StepAll(1) => "every minute".to_string(),
        Shape::StepAll(n) => format!("every {n} minutes"),
        Shape::Single(v) => format!("minute {v}"),
        Shape::Range(a, b) => format!("every minute from minute {a} through {b}"),
        Shape::RangeStep(a, b, n) => format!("every {n} minutes from minute {a} through {b}"),
        Shape::Values(values) => format!("minute {}", value_words(&values, None)),
    };
    let minute_is_every = matches!(minute.shape(), Shape::Every | Shape::StepAll(_));
    if minute_is_every && hour.star {
        return minute_text;
    }
    let hour_text = match hour.shape() {
        Shape::Every | Shape::StepAll(1) => "past every hour".to_string(),
        Shape::StepAll(n) => format!("past every {n} hours"),
        Shape::Single(v) => format!("past hour {v}"),
        Shape::Range(a, b) => format!("past every hour from {a} through {b}"),
        Shape::RangeStep(a, b, n) => format!("past every {n} hours from {a} through {b}"),
        Shape::Values(values) => format!("past hour {}", value_words(&values, None)),
    };
    let connector = if minute_is_every { "" } else { "at " };
    format!("{connector}{minute_text} {hour_text}")
}

fn describe_day_of_month(field: &Field) -> Option<String> {
    if field.star {
        return None;
    }
    Some(match field.shape() {
        Shape::Every => return None,
        Shape::StepAll(1) => return None,
        Shape::StepAll(n) => format!("every {n} days of the month"),
        Shape::Single(v) => format!("on day {v} of the month"),
        Shape::Range(a, b) => format!("on days {a} through {b} of the month"),
        Shape::RangeStep(a, b, n) => format!("every {n} days from day {a} through {b}"),
        Shape::Values(values) => format!("on day {} of the month", value_words(&values, None)),
    })
}

fn describe_month(field: &Field) -> Option<String> {
    if field.star {
        return None;
    }
    let names: &[&str] = &MONTH_NAMES;
    Some(match field.shape() {
        Shape::Every => return None,
        Shape::StepAll(1) => return None,
        Shape::StepAll(n) => format!("every {n} months"),
        Shape::Single(v) => format!("in {}", names[(v - 1) as usize]),
        Shape::Range(a, b) => format!(
            "in {} through {}",
            names[(a - 1) as usize],
            names[(b - 1) as usize]
        ),
        Shape::RangeStep(a, b, n) => format!(
            "every {n} months from {} through {}",
            names[(a - 1) as usize],
            names[(b - 1) as usize]
        ),
        Shape::Values(values) => {
            let shifted: Vec<u32> = values.iter().map(|v| v - 1).collect();
            format!("in {}", value_words(&shifted, Some(names)))
        }
    })
}

fn describe_day_of_week(field: &Field) -> Option<String> {
    if field.star {
        return None;
    }
    let names: &[&str] = &WEEKDAY_NAMES;
    Some(match field.shape() {
        Shape::Every => return None,
        Shape::StepAll(1) => return None,
        Shape::StepAll(n) => format!("every {n} days of the week"),
        Shape::Single(v) => format!("on {}", names[v as usize]),
        Shape::Range(a, b) => format!("on {} through {}", names[a as usize], names[b as usize]),
        Shape::RangeStep(a, b, n) => format!(
            "every {n} days of the week from {} through {}",
            names[a as usize], names[b as usize]
        ),
        Shape::Values(values) => format!("on {}", value_words(&values, Some(names))),
    })
}

#[cfg(test)]
mod tests;
