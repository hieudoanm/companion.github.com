use rune::{Color, El, col, el, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize, Kit};

use super::common::{badge, card_children, faint, label, metric, scroll_page};
use crate::state::{State, View};
use crate::theme;

fn nav_card(
    view: View,
    title: &'static str,
    description: &'static str,
    color: Color,
    _s: &State,
    k: &Kit,
) -> El {
    col()
        .grow(1.0)
        .flex_basis(0.0)
        .min_w(0.0)
        .padding(16.0)
        .gap(10.0)
        .fill(k.c.layer_01)
        .border(1.0, k.c.border_muted)
        .radius(14.0)
        .child(
            row()
                .items_center()
                .gap(8.0)
                .child(badge(title, color, k))
                .child(el().grow(1.0)),
        )
        .child(
            text(description)
                .font(k.ty.small)
                .color(k.c.text_muted)
                .w_full()
                .wrap(),
        )
        .child(
            Button::new("Open")
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Small)
                .on_press(move |s: &mut State, _: &mut rune::Tx| s.view = view)
                .build(k),
        )
}

pub fn view(s: &State, k: &Kit) -> El {
    let repos = s.repos.as_ref().map_or(0, Vec::len) as u64;
    let pulls = s.pulls.as_ref().map_or(0, Vec::len) as u64;
    let issues = s.issues.as_ref().map_or(0, Vec::len) as u64;
    let actions = s.actions.as_ref().map_or(0, Vec::len) as u64;
    let contributions = s
        .wrapped
        .as_ref()
        .map_or(0, |stats| stats.total_contributions);

    scroll_page(vec![
        col()
            .w_full()
            .gap(6.0)
            .child(
                text("Your GitHub workspace, local-first")
                    .font(rune::TextStyle::new(24.0, 620.0).lh(28.0))
                    .color(k.c.text_base),
            )
            .child(
                text(format!(
                    "Signed in as @{} · API calls go directly to api.github.com",
                    s.viewer_login
                ))
                .font(k.ty.small)
                .color(k.c.text_muted)
                .w_full()
                .truncate(),
            ),
        row()
            .w_full()
            .gap(12.0)
            .child(metric("Repositories", repos.to_string(), "owned or affiliated", theme::info(), k))
            .child(metric("Open PRs", pulls.to_string(), "across your repositories", theme::success(), k))
            .child(metric("Open issues", issues.to_string(), "triage and close", theme::cyan(), k))
            .child(metric("Active runs", actions.to_string(), "queued or running", theme::warning(), k))
            .child(metric("Contributions", contributions.to_string(), "last twelve months", theme::violet(), k)),
        row()
            .w_full()
            .gap(12.0)
            .child(nav_card(
                View::Repositories,
                "Dashboard",
                "Repositories, CI state, pull requests, issues, and repository health at a glance.",
                theme::info(),
                s,
                k,
            ))
            .child(nav_card(
                View::Wrapped,
                "Wrapped",
                "A native year-in-review with streaks, languages, top repositories, and story cards.",
                theme::violet(),
                s,
                k,
            ))
            .child(nav_card(
                View::Following,
                "Following",
                "The categorized directory of followed GitHub users and organizations.",
                theme::cyan(),
                s,
                k,
            )),
        card_children(
            vec![
                label("Local-first token handling", k),
                faint(
                    "The native Rune app keeps the entered token only in memory. Unlike the browser shell, it does not write the token to localStorage or a plain-text config file.",
                    k,
                ),
            ],
            k,
        ),
    ])
}
