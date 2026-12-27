use rune::{El, col, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize, Kit, TextInput};

use super::common::{badge, ci_badge, faint, loading_or_error, open_button, scroll_page};
use crate::api;
use crate::models::PullRequest;
use crate::state::State;
use crate::theme;

pub(crate) fn group_pull_indexes<'a>(
    pulls: &'a [PullRequest],
    indexes: &[usize],
) -> Vec<(&'a str, Vec<usize>)> {
    let mut groups: Vec<(&str, Vec<usize>)> = Vec::new();
    for &index in indexes {
        let pull = &pulls[index];
        let branch = if pull.head_ref.is_empty() {
            "(unknown branch)"
        } else {
            pull.head_ref.as_str()
        };
        if let Some((_, indexes)) = groups.iter_mut().find(|(name, _)| *name == branch) {
            indexes.push(index);
        } else {
            groups.push((branch, vec![index]));
        }
    }
    groups.sort_by(|(left, _), (right, _)| {
        left.to_lowercase()
            .cmp(&right.to_lowercase())
            .then_with(|| left.cmp(right))
    });
    for (_, indexes) in &mut groups {
        indexes.sort_by(|left, right| {
            let left_pull = &pulls[*left];
            let right_pull = &pulls[*right];
            left_pull
                .repository
                .to_lowercase()
                .cmp(&right_pull.repository.to_lowercase())
                .then_with(|| left_pull.repository.cmp(&right_pull.repository))
                .then_with(|| left_pull.number.cmp(&right_pull.number))
        });
    }
    groups
}

fn pull_row(index: usize, pull: &PullRequest, s: &State, k: &Kit) -> El {
    let key = pull.key();
    let result = s.merge_results.get(&key);
    let merging = s.merging.as_deref() == Some(key.as_str());
    let mut row = row()
        .w_full()
        .items_center()
        .gap(10.0)
        .py(8.0)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(ci_badge(pull.ci_state.as_deref(), k))
        .child(
            col()
                .grow(1.0)
                .flex_basis(0.0)
                .min_w(0.0)
                .gap(2.0)
                .child(
                    text(format!("{} · {}", key, pull.title))
                        .font(k.ty.small_medium)
                        .color(k.c.text_base)
                        .truncate(),
                )
                .child(
                    text(format!(
                        "{} · {} → {} · {}",
                        pull.author,
                        pull.head_ref,
                        pull.base_ref,
                        crate::models::time_ago_now(&pull.updated_at)
                    ))
                    .font(k.ty.caption())
                    .color(k.c.text_faint)
                    .truncate(),
                ),
        );
    if pull.is_draft {
        row = row.child(badge("draft", k.c.text_faint, k));
    }
    if let Some(result) = result {
        row = row.child(badge(
            if merging {
                "merging…"
            } else if result.ok {
                "merged"
            } else {
                "failed"
            },
            if result.ok {
                theme::success()
            } else {
                theme::danger()
            },
            k,
        ));
    }
    row.child(open_button(pull.url.clone(), k)).child(
        Button::new(if merging {
            "Merging…"
        } else {
            "Squash & merge"
        })
        .variant(ButtonVariant::Submit)
        .control_size(ControlSize::Small)
        .disabled(!pull.can_merge() || merging || s.merging.is_some())
        .on_press(move |s: &mut State, _: &mut rune::Tx| api::merge_pull_request(s, index))
        .build(k),
    )
}

pub fn view(s: &State, k: &Kit) -> El {
    let input = TextInput::new(&s.pulls_filter)
        .label("Search pull requests")
        .placeholder("Search title, repository, branch, author…")
        .clear_button()
        .width(None)
        .on_edit(|s: &mut State| &mut s.pulls_filter)
        .build(k);
    if let Some(state_view) = loading_or_error(s.pulls_loading, &s.pulls_error, None, k) {
        return scroll_page(vec![input, state_view]);
    }
    let pulls = s.pulls.as_ref().map_or(&[][..], Vec::as_slice);
    if pulls.is_empty() {
        return scroll_page(vec![
            input,
            loading_or_error(false, "", Some("No open pull requests."), k).unwrap_or_else(col),
        ]);
    }

    let query = s.pulls_filter.text.trim().to_lowercase();
    let visible_indexes: Vec<usize> = pulls
        .iter()
        .enumerate()
        .filter(|(_, pull)| pull.matches_search(&query))
        .map(|(index, _)| index)
        .collect();
    let groups = group_pull_indexes(pulls, &visible_indexes);
    let mut rows = Vec::new();
    for (branch, indexes) in groups {
        rows.push(
            text(format!(
                "{branch} · {} pull request{}",
                indexes.len(),
                if indexes.len() == 1 { "" } else { "s" }
            ))
            .font(k.ty.caption().tracking(0.7))
            .color(k.c.text_faint)
            .w_full()
            .truncate()
            .pt(8.0),
        );
        rows.extend(
            indexes
                .into_iter()
                .map(|index| pull_row(index, &pulls[index], s, k)),
        );
    }

    let mut summary = format!(
        "{} open pull requests · page {} · squash merge uses the GitHub REST API",
        s.pulls_total,
        s.pulls_page + 1
    );
    if !query.is_empty() {
        summary.push_str(&format!(
            " · {} of {} shown",
            visible_indexes.len(),
            pulls.len()
        ));
    }
    let pagination = row()
        .w_full()
        .items_center()
        .gap(8.0)
        .child(text(summary).font(k.ty.small).color(k.c.text_muted))
        .child(rune::el().grow(1.0))
        .child(
            Button::new("‹ Previous")
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Small)
                .disabled(s.pulls_page == 0 || s.pulls_loading)
                .on_press(|s: &mut State| api::previous_pull_page(s))
                .build(k),
        )
        .child(
            Button::new("Next ›")
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Small)
                .disabled(!s.pulls_has_next || s.pulls_loading)
                .on_press(|s: &mut State| api::next_pull_page(s))
                .build(k),
        );

    let mut children = vec![input, pagination];
    if visible_indexes.is_empty() {
        children.push(faint(
            format!("No pull requests match “{}”.", s.pulls_filter.text.trim()),
            k,
        ));
    } else {
        children.push(super::common::card_children(rows, k));
    }
    scroll_page(children)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pull(branch: &str, repository: &str, number: u64) -> PullRequest {
        PullRequest {
            number,
            repository: repository.into(),
            head_ref: branch.into(),
            ..PullRequest::default()
        }
    }

    #[test]
    fn pull_groups_sort_branches_and_repositories_alphabetically() {
        let pulls = vec![
            pull("zeta", "owner/zed", 1),
            pull("alpha", "owner/zed", 2),
            pull("alpha", "owner/alpha", 3),
            pull("beta", "owner/middle", 4),
        ];

        let indexes: Vec<usize> = (0..pulls.len()).collect();
        let groups = group_pull_indexes(&pulls, &indexes);

        assert_eq!(
            groups,
            vec![("alpha", vec![2, 1]), ("beta", vec![3]), ("zeta", vec![0]),]
        );
    }

    #[test]
    fn empty_branch_sorts_as_unknown_group() {
        let pulls = vec![pull("", "owner/zed", 1), pull("alpha", "owner/alpha", 2)];

        let indexes: Vec<usize> = (0..pulls.len()).collect();
        let groups = group_pull_indexes(&pulls, &indexes);

        assert_eq!(groups[0].0, "(unknown branch)");
        assert_eq!(groups[1].0, "alpha");
    }
}
