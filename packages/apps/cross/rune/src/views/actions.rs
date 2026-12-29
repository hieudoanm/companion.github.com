use rune::{El, col, row, text};
use rune_kit::{Kit, TextInput};

use super::common::{
    badge, card_children, faint, label, loading_or_error, open_button, scroll_page, status_badge,
};
use crate::models::ActionRun;
use crate::state::State;
use crate::theme;

pub fn group_action_runs<'a>(runs: &[&'a ActionRun]) -> Vec<(&'a str, Vec<&'a ActionRun>)> {
    let mut groups: Vec<(&str, Vec<&ActionRun>)> = Vec::new();
    for run in runs {
        let repository = if run.repo.is_empty() {
            "(unknown repository)"
        } else {
            run.repo.as_str()
        };
        if let Some((_, grouped)) = groups.iter_mut().find(|(name, _)| *name == repository) {
            grouped.push(*run);
        } else {
            groups.push((repository, vec![*run]));
        }
    }
    groups.sort_by(|(left, _), (right, _)| {
        left.to_lowercase()
            .cmp(&right.to_lowercase())
            .then_with(|| left.cmp(right))
    });
    for (_, grouped) in &mut groups {
        grouped.sort_by(|left, right| {
            right
                .created_at
                .cmp(&left.created_at)
                .then_with(|| left.id.cmp(&right.id))
        });
    }
    groups
}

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
            text(format!("{} · {}", run.name, run.title))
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
    let input = TextInput::new(&s.actions_filter)
        .label("Search workflow runs")
        .placeholder("Search repository, workflow, branch, event, runner…")
        .clear_button()
        .width(None)
        .on_edit(|s: &mut State| &mut s.actions_filter)
        .build(k);
    if let Some(state_view) = loading_or_error(s.actions_loading, &s.actions_error, None, k) {
        return scroll_page(vec![input, state_view, concurrency_table(k)]);
    }
    let runs = s.actions.as_ref().map_or(&[][..], Vec::as_slice);
    if runs.is_empty() {
        return scroll_page(vec![
            input,
            loading_or_error(false, "", Some("No queued or running workflow runs."), k)
                .unwrap_or_else(col),
            concurrency_table(k),
        ]);
    }

    let query = s.actions_filter.text.trim().to_lowercase();
    let filtered: Vec<_> = runs
        .iter()
        .filter(|run| run.matches_search(&query))
        .collect();
    let running = filtered
        .iter()
        .filter(|run| run.status == "in_progress")
        .count();
    let queued = filtered.len().saturating_sub(running);
    let macos_jobs: u64 = filtered.iter().map(|run| run.macos_jobs()).sum();
    let mut summary =
        format!("{running} running · {queued} queued · {macos_jobs} macOS jobs (free tier cap: 5)");
    if !query.is_empty() {
        summary.push_str(&format!(" · {} of {} shown", filtered.len(), runs.len()));
    }

    let mut children = vec![
        input,
        text(summary)
            .font(k.ty.small)
            .color(k.c.text_muted)
            .w_full()
            .wrap(),
    ];
    if filtered.is_empty() {
        children.push(faint(
            format!("No workflow runs match “{}”.", s.actions_filter.text.trim()),
            k,
        ));
    } else {
        let mut rows = Vec::new();
        for (repository, grouped) in group_action_runs(&filtered) {
            rows.push(
                text(format!(
                    "{repository} · {} workflow run{}",
                    grouped.len(),
                    if grouped.len() == 1 { "" } else { "s" }
                ))
                .font(k.ty.caption().tracking(0.7))
                .color(k.c.text_faint)
                .w_full()
                .truncate()
                .pt(8.0),
            );
            rows.extend(grouped.into_iter().map(|run| run_row(run, k)));
        }
        children.push(card_children(rows, k));
    }
    children.push(concurrency_table(k));
    scroll_page(children)
}
