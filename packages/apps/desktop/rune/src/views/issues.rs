use rune::{El, col, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize, Kit, TextInput};

use super::common::{badge, faint, loading_or_error, open_button, scroll_page};
use crate::api;
use crate::models::Issue;
use crate::state::State;
use crate::theme;

pub(crate) fn group_issue_indexes<'a>(
    issues: &'a [Issue],
    indexes: &[usize],
) -> Vec<(&'a str, Vec<usize>)> {
    let mut groups: Vec<(&str, Vec<usize>)> = Vec::new();
    for &index in indexes {
        let issue = &issues[index];
        let repository = if issue.repository.is_empty() {
            "(unknown repository)"
        } else {
            issue.repository.as_str()
        };
        if let Some((_, indexes)) = groups.iter_mut().find(|(name, _)| *name == repository) {
            indexes.push(index);
        } else {
            groups.push((repository, vec![index]));
        }
    }
    groups.sort_by(|(left, _), (right, _)| {
        left.to_lowercase()
            .cmp(&right.to_lowercase())
            .then_with(|| left.cmp(right))
    });
    for (_, indexes) in &mut groups {
        indexes.sort_by(|left, right| issues[*left].number.cmp(&issues[*right].number));
    }
    groups
}

fn close_button(
    index: usize,
    copy: &'static str,
    reason: &'static str,
    variant: ButtonVariant,
    s: &State,
    k: &Kit,
) -> El {
    Button::new(copy)
        .variant(variant)
        .control_size(ControlSize::Small)
        .disabled(s.closing.is_some())
        .on_press(move |s: &mut State, _: &mut rune::Tx| api::close_issue(s, index, reason))
        .build(k)
}

fn issue_row(index: usize, issue: &Issue, s: &State, k: &Kit) -> El {
    let key = issue.key();
    let result = s.issue_results.get(&key);
    let closing = s.closing.as_deref() == Some(key.as_str());
    let mut details = col()
        .grow(1.0)
        .flex_basis(0.0)
        .min_w(0.0)
        .gap(2.0)
        .child(
            text(format!("#{} · {}", issue.number, issue.title))
                .font(k.ty.small_medium)
                .color(k.c.text_base)
                .truncate(),
        )
        .child(
            text(format!(
                "{} · {} comment{} · {}",
                issue.author,
                issue.comments,
                if issue.comments == 1 { "" } else { "s" },
                crate::models::time_ago_now(&issue.updated_at)
            ))
            .font(k.ty.caption())
            .color(k.c.text_faint)
            .truncate(),
        );
    if !issue.labels.is_empty() {
        let mut labels = row().w_full().items_center().gap(4.0).flex_wrap();
        for label in &issue.labels {
            labels = labels.child(badge(label, theme::info(), k));
        }
        details = details.child(labels);
    }

    let mut row = row()
        .w_full()
        .items_center()
        .gap(10.0)
        .py(8.0)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(badge("issue", theme::info(), k))
        .child(details);
    if let Some(result) = result {
        row = row.child(badge(
            if closing {
                "closing…"
            } else if result.ok {
                "closed"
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
    row.child(open_button(issue.url.clone(), k))
        .child(close_button(
            index,
            if closing { "Closing…" } else { "Complete" },
            "completed",
            ButtonVariant::Submit,
            s,
            k,
        ))
        .child(close_button(
            index,
            if closing { "Closing…" } else { "Not planned" },
            "not_planned",
            ButtonVariant::Outline,
            s,
            k,
        ))
}

pub fn view(s: &State, k: &Kit) -> El {
    let input = TextInput::new(&s.issues_filter)
        .label("Search issues")
        .placeholder("Search title, repository, author, label…")
        .clear_button()
        .width(None)
        .on_edit(|s: &mut State| &mut s.issues_filter)
        .build(k);
    if let Some(state_view) = loading_or_error(s.issues_loading, &s.issues_error, None, k) {
        return scroll_page(vec![input, state_view]);
    }
    let issues = s.issues.as_ref().map_or(&[][..], Vec::as_slice);
    if issues.is_empty() {
        return scroll_page(vec![
            input,
            loading_or_error(false, "", Some("No open issues."), k).unwrap_or_else(col),
        ]);
    }

    let query = s.issues_filter.text.trim().to_lowercase();
    let visible_indexes: Vec<usize> = issues
        .iter()
        .enumerate()
        .filter(|(_, issue)| issue.matches_search(&query))
        .map(|(index, _)| index)
        .collect();
    let groups = group_issue_indexes(issues, &visible_indexes);
    let mut rows = Vec::new();
    for (repository, indexes) in groups {
        rows.push(
            text(format!(
                "{repository} · {} issue{}",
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
                .map(|index| issue_row(index, &issues[index], s, k)),
        );
    }

    let mut summary = format!(
        "{} open issues · page {} · close actions use the GitHub REST API",
        s.issues_total,
        s.issues_page + 1
    );
    if !query.is_empty() {
        summary.push_str(&format!(
            " · {} of {} shown",
            visible_indexes.len(),
            issues.len()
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
                .disabled(s.issues_page == 0 || s.issues_loading)
                .on_press(|s: &mut State| api::previous_issue_page(s))
                .build(k),
        )
        .child(
            Button::new("Next ›")
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Small)
                .disabled(!s.issues_has_next || s.issues_loading)
                .on_press(|s: &mut State| api::next_issue_page(s))
                .build(k),
        );

    let mut children = vec![input, pagination];
    if visible_indexes.is_empty() {
        children.push(faint(
            format!("No issues match “{}”.", s.issues_filter.text.trim()),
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

    fn issue(repository: &str, number: u64) -> Issue {
        Issue {
            number,
            repository: repository.into(),
            ..Issue::default()
        }
    }

    #[test]
    fn issue_groups_sort_repositories_alphabetically() {
        let issues = vec![
            issue("owner/zed", 3),
            issue("owner/alpha", 2),
            issue("owner/alpha", 1),
            issue("", 4),
        ];

        let indexes: Vec<usize> = (0..issues.len()).collect();
        let groups = group_issue_indexes(&issues, &indexes);

        assert_eq!(
            groups,
            vec![
                ("(unknown repository)", vec![3]),
                ("owner/alpha", vec![2, 1]),
                ("owner/zed", vec![0]),
            ]
        );
    }
}
