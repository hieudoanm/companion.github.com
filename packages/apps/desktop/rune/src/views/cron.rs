use rune::{El, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize, Kit, TextInput};

use super::common::{badge, card_children, faint, label, scroll_page};
use crate::state::State;
use crate::theme;

const EXAMPLES: [(&str, &str); 6] = [
    ("Every 5 minutes", "*/5 * * * *"),
    ("Hourly", "0 * * * *"),
    ("Weekdays 09:00", "0 9 * * 1-5"),
    ("Midnight UTC", "0 0 * * *"),
    ("Mondays 09:00", "0 9 * * 1"),
    ("First of month", "0 0 1 * *"),
];

const REFERENCE: [(&str, &str, &str); 5] = [
    ("minute", "0–59", "* */5 0,30 10-20"),
    ("hour", "0–23", "* */2 9 9-17"),
    ("day-of-month", "1–31", "* 1 1,15 */2"),
    ("month", "1–12", "* 1 6-8 */3"),
    ("day-of-week", "0–6 (0 = Sunday)", "* 0 1-5 1,3,5"),
];

fn now_unix() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or(0)
}

fn result_card(expression: &str, k: &Kit) -> El {
    if expression.is_empty() {
        return card_children(
            vec![
                label("Cron schedule", k),
                faint(
                    "Enter a five-field POSIX cron expression — minute hour day-of-month month day-of-week.",
                    k,
                ),
            ],
            k,
        );
    }
    match github_cron::Schedule::parse(expression) {
        Ok(schedule) => {
            let mut rows = vec![
                label("Cron schedule", k),
                row()
                    .w_full()
                    .items_center()
                    .gap(8.0)
                    .child(badge("valid for GitHub Actions", theme::success(), k))
                    .child(
                        text(schedule.describe())
                            .font(k.ty.small_medium)
                            .color(k.c.text_base)
                            .grow(1.0)
                            .flex_basis(0.0)
                            .min_w(0.0)
                            .wrap(),
                    ),
                label("Next occurrences", k),
            ];
            let next = schedule.next_after(now_unix(), 5);
            if next.is_empty() {
                rows.push(faint(
                    "No occurrences within the next 9 years — the expression may be impossible (for example February 31).",
                    k,
                ));
            } else {
                rows.extend(next.into_iter().map(|unix| {
                    text(github_cron::format_unix_utc(unix))
                        .font(k.ty.mono)
                        .color(theme::info())
                        .w_full()
                }));
            }
            card_children(rows, k)
        }
        Err(error) => card_children(
            vec![
                label("Cron schedule", k),
                row()
                    .w_full()
                    .items_center()
                    .gap(8.0)
                    .child(badge("invalid", theme::danger(), k))
                    .child(
                        text(error.message)
                            .font(k.ty.small)
                            .color(theme::danger())
                            .grow(1.0)
                            .flex_basis(0.0)
                            .min_w(0.0)
                            .wrap(),
                    ),
            ],
            k,
        ),
    }
}

pub fn view(s: &State, k: &Kit) -> El {
    let input = TextInput::new(&s.cron_input)
        .placeholder("0 9 * * 1-5")
        .clear_button()
        .width(None)
        .on_edit(|s: &mut State| &mut s.cron_input)
        .build(k);
    let expression = s.cron_input.text.trim().to_string();

    let example_buttons = EXAMPLES
        .iter()
        .map(|(name, expression)| {
            let expression = *expression;
            Button::new(*name)
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Small)
                .on_press(move |s: &mut State, _: &mut rune::Tx| {
                    s.cron_input.text = expression.to_string();
                    let end = s.cron_input.text.len();
                    s.cron_input.set_caret(end);
                })
                .build(k)
        })
        .collect::<Vec<_>>();

    scroll_page(vec![
        input,
        row().w_full().items_center().child(
            text("minute hour day-of-month month day-of-week — UTC, like GitHub Actions on.schedule")
                .font(k.ty.small)
                .color(k.c.text_muted)
                .grow(1.0)
                .flex_basis(0.0)
                .min_w(0.0)
                .wrap(),
        ),
        result_card(&expression, k),
        card_children(
            std::iter::once(label("Examples", k))
                .chain(std::iter::once(
                    row()
                        .w_full()
                        .items_center()
                        .gap(6.0)
                        .flex_wrap()
                        .children(example_buttons),
                ))
                .collect(),
            k,
        ),
        card_children(
            std::iter::once(label("Field reference", k))
                .chain(REFERENCE.iter().map(|(name, values, examples)| {
                    row()
                        .w_full()
                        .items_center()
                        .gap(10.0)
                        .py(3.0)
                        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
                        .child(
                            text(*name)
                                .font(k.ty.small_medium)
                                .color(k.c.text_base)
                                .w(110.0)
                                .truncate(),
                        )
                        .child(
                            text(*values)
                                .font(k.ty.mono)
                                .color(theme::violet())
                                .w(150.0)
                                .truncate(),
                        )
                        .child(
                            text(*examples)
                                .font(k.ty.mono)
                                .color(k.c.text_faint)
                                .grow(1.0)
                                .flex_basis(0.0)
                                .min_w(0.0)
                                .truncate(),
                        )
                }))
                .chain(std::iter::once(faint(
                    "Operators: * any value · , list · - range · / step. When both day-of-month and day-of-week are restricted, the schedule fires when either matches (POSIX rule, as used by GitHub Actions).",
                    k,
                )))
                .collect(),
            k,
        ),
        card_children(
            std::iter::once(label("GitHub Actions", k))
                .chain(
                    github_cron::GITHUB_ACTIONS_NOTES
                        .iter()
                        .map(|note| faint(*note, k)),
                )
                .chain(std::iter::once(
                    text("on:\n  schedule:\n    - cron: \"0 9 * * 1-5\"")
                        .font(k.ty.mono)
                        .color(theme::info())
                        .w_full()
                        .wrap(),
                ))
                .collect(),
            k,
        ),
    ])
}
