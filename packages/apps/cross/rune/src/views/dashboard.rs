use rune::{Align, El, col, row, text};
use rune_kit::{Kit, TextInput};

use super::common::{
    card_children, ci_badge, faint, loading_or_error, open_button, right_cell, scroll_page,
};
use crate::models::Repository;
use crate::state::State;
use crate::theme;

fn header_cell(copy: &'static str, width: f32, k: &Kit) -> El {
    text(copy)
        .font(k.ty.caption().tracking(0.5))
        .color(k.c.text_faint)
        .w(width)
        .align(Align::End)
        .truncate()
}

fn dashboard_header(k: &Kit) -> El {
    row()
        .w_full()
        .items_center()
        .gap(10.0)
        .child(
            text("Repository")
                .font(k.ty.caption().tracking(0.5))
                .color(k.c.text_faint)
                .grow(1.0)
                .flex_basis(0.0)
                .min_w(0.0)
                .truncate(),
        )
        .child(header_cell("★", 54.0, k))
        .child(header_cell("Forks", 54.0, k))
        .child(header_cell("Issues", 54.0, k))
        .child(header_cell("PRs", 54.0, k))
        .child(
            text("CI")
                .font(k.ty.caption().tracking(0.5))
                .color(k.c.text_faint)
                .w(88.0)
                .truncate(),
        )
}

fn repo_row(repo: &Repository, k: &Kit) -> El {
    row()
        .w_full()
        .items_center()
        .gap(10.0)
        .py(7.0)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(
            col()
                .grow(1.0)
                .flex_basis(0.0)
                .min_w(0.0)
                .gap(1.0)
                .child(
                    text(&repo.name_with_owner)
                        .font(k.ty.small_medium)
                        .color(k.c.text_base)
                        .truncate(),
                )
                .child(
                    text(if repo.is_private { "Private" } else { "Public" })
                        .font(k.ty.caption())
                        .color(if repo.is_private {
                            theme::warning()
                        } else {
                            theme::success()
                        }),
                ),
        )
        .child(right_cell(repo.stars.to_string(), 54.0, k))
        .child(right_cell(repo.forks.to_string(), 54.0, k))
        .child(right_cell(repo.issues.to_string(), 54.0, k))
        .child(right_cell(repo.pull_requests.to_string(), 54.0, k))
        .child(ci_badge(repo.ci_state.as_deref(), k))
        .child(crate::views::common::spacer(8.0))
        .child(open_button(repo.url.clone(), k))
}

pub fn view(s: &State, k: &Kit) -> El {
    let input = TextInput::new(&s.repos_filter)
        .label("Search repositories")
        .placeholder("Search repositories, sites, visibility…")
        .clear_button()
        .width(None)
        .on_edit(|s: &mut State| &mut s.repos_filter)
        .build(k);
    if let Some(state_view) = loading_or_error(s.repos_loading, &s.repos_error, None, k) {
        return scroll_page(vec![input, state_view]);
    }
    let repos = s.repos.as_ref().map_or(&[][..], Vec::as_slice);
    if repos.is_empty() {
        return scroll_page(vec![
            input,
            loading_or_error(false, "", Some("No repositories found."), k).unwrap_or_else(col),
        ]);
    }

    let query = s.repos_filter.text.trim().to_lowercase();
    let filtered: Vec<_> = repos
        .iter()
        .filter(|repo| repo.matches_search(&query))
        .collect();
    let summary = if query.is_empty() {
        format!("{} repositories", repos.len())
    } else {
        format!("{} of {} repositories", filtered.len(), repos.len())
    };
    let summary = row()
        .w_full()
        .items_center()
        .child(text(summary).font(k.ty.small).color(k.c.text_muted));
    if filtered.is_empty() {
        return scroll_page(vec![
            input,
            summary,
            faint(
                format!("No repositories match “{}”.", s.repos_filter.text.trim()),
                k,
            ),
        ]);
    }

    let mut rows = vec![dashboard_header(k)];
    rows.extend(filtered.iter().map(|repo| repo_row(repo, k)));

    scroll_page(vec![input, summary, card_children(rows, k)])
}
