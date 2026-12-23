use rune::{El, col, row, text};
use rune_kit::Kit;

use super::common::{
    card_children, ci_badge, loading_or_error, open_button, right_cell, scroll_page, table_header,
};
use crate::models::Repository;
use crate::state::State;
use crate::theme;

fn repo_row(repo: &Repository, k: &Kit) -> El {
    row()
        .w_full()
        .items_center()
        .gap(10.0)
        .py(7.0)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(
            col()
                .w(285.0)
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
    if let Some(state_view) = loading_or_error(s.repos_loading, &s.repos_error, None, k) {
        return scroll_page(vec![state_view]);
    }
    let repos = s.repos.as_ref().map_or(&[][..], Vec::as_slice);
    if repos.is_empty() {
        return scroll_page(vec![
            loading_or_error(false, "", Some("No repositories found."), k).unwrap_or_else(col),
        ]);
    }

    let mut rows = vec![table_header(
        &[
            ("Repository", 285.0),
            ("★", 54.0),
            ("Forks", 54.0),
            ("Issues", 54.0),
            ("PRs", 54.0),
            ("CI", 88.0),
        ],
        k,
    )];
    rows.extend(repos.iter().map(|repo| repo_row(repo, k)));

    scroll_page(vec![
        row().w_full().items_center().child(
            text(format!("{} repositories", repos.len()))
                .font(k.ty.small)
                .color(k.c.text_muted),
        ),
        card_children(rows, k),
    ])
}
