use rune::{El, col, row, text};
use rune_kit::Kit;

use super::common::{
    badge, card_children, faint, label, loading_or_error, open_button, scroll_page, status_badge,
};
use crate::models::ActionRun;
use crate::state::State;
use crate::theme;

fn run_row(run: &ActionRun, k: &Kit) -> El {
    let mut runner_badges = row().w_full().items_center().gap(4.0).flex_wrap();
    for (label, count) in &run.runners {
        let color = if label.starts_with("macos") {
            theme::violet()
        } else {
            k.c.text_faint
        };
        runner_badges = runner_badges.child(badge(
            format!(
                "{}{}",
                label.replace("-latest", ""),
                if *count > 1 {
                    format!(" ×{count}")
                } else {
                    String::new()
                }
            ),
            color,
            k,
        ));
    }

    let mut details = col()
        .grow(1.0)
        .flex_basis(0.0)
        .min_w(0.0)
        .gap(3.0)
        .child(
            text(format!("{} · {} · {}", run.repo, run.name, run.title))
                .font(k.ty.small_medium)
                .color(k.c.text_base)
                .truncate(),
        )
        .child(
            text(format!(
                "{} · {} · attempt {} · {}",
                run.branch,
                run.event,
                run.attempt,
                crate::models::time_ago_now(&run.created_at)
            ))
            .font(k.ty.caption())
            .color(k.c.text_faint)
            .truncate(),
        );
    if !run.runners.is_empty() {
        details = details.child(runner_badges);
    }

    row()
        .w_full()
        .items_center()
        .gap(10.0)
        .py(8.0)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(status_badge(&run.status, k))
        .child(details)
        .child(open_button(run.url.clone(), k))
}

fn concurrency_table(k: &Kit) -> El {
    let rows = [
        ("GitHub Free", "20", "shared", "shared", "5"),
        ("GitHub Pro", "40", "shared", "shared", "5"),
        ("GitHub Team", "60", "shared", "shared", "5"),
        ("GitHub Enterprise", "500", "shared", "shared", "50"),
    ];
    card_children(
        std::iter::once(label("Concurrent job limits", k))
            .chain(rows.iter().map(|row_values| {
                row().w_full().items_center().gap(10.0).child(
                    text(format!(
                        "{} · total {} · Linux {} · Windows {} · macOS {}",
                        row_values.0, row_values.1, row_values.2, row_values.3, row_values.4
                    ))
                    .font(k.ty.small)
                    .color(k.c.text_muted)
                    .w_full()
                    .wrap(),
                )
            }))
            .chain(std::iter::once(faint(
                "Linux and Windows jobs draw from the total pool; macOS has its own smaller account-wide cap.",
                k,
            )))
            .collect(),
        k,
    )
}

pub fn view(s: &State, k: &Kit) -> El {
    if let Some(state_view) = loading_or_error(s.actions_loading, &s.actions_error, None, k) {
        return scroll_page(vec![state_view]);
    }
    let runs = s.actions.as_ref().map_or(&[][..], Vec::as_slice);
    if runs.is_empty() {
        return scroll_page(vec![
            loading_or_error(false, "", Some("No queued or running workflow runs."), k)
                .unwrap_or_else(col),
            concurrency_table(k),
        ]);
    }

    let running = runs
        .iter()
        .filter(|run| run.status == "in_progress")
        .count();
    let queued = runs.len().saturating_sub(running);
    let macos_jobs: u64 = runs.iter().map(ActionRun::macos_jobs).sum();
    scroll_page(vec![
        text(format!(
            "{running} running · {queued} queued · {macos_jobs} macOS jobs (free tier cap: 5)"
        ))
        .font(k.ty.small)
        .color(k.c.text_muted)
        .w_full()
        .wrap(),
        card_children(runs.iter().map(|run| run_row(run, k)).collect(), k),
        concurrency_table(k),
    ])
}
