use rune::{El, col, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize, Kit, TextInput};

use super::common::{
    badge, card_children, faint, label, loading_or_error, muted, open_button, scroll_page,
};
use crate::api;
use crate::models::{Artifact, format_bytes, time_ago_now, time_until_now};
use crate::state::State;
use crate::theme;

pub fn group_artifact_indexes<'a>(
    artifacts: &'a [Artifact],
    indexes: &[usize],
) -> Vec<(&'a str, Vec<usize>)> {
    let mut groups: Vec<(&str, Vec<usize>)> = Vec::new();
    for &index in indexes {
        let artifact = &artifacts[index];
        let repository = if artifact.repo.is_empty() {
            "(unknown repository)"
        } else {
            artifact.repo.as_str()
        };
        if let Some((_, grouped)) = groups.iter_mut().find(|(name, _)| *name == repository) {
            grouped.push(index);
        } else {
            groups.push((repository, vec![index]));
        }
    }
    groups.sort_by(|(left, _), (right, _)| {
        left.to_lowercase()
            .cmp(&right.to_lowercase())
            .then_with(|| left.cmp(right))
    });
    for (_, grouped) in &mut groups {
        grouped.sort_by(|left, right| {
            artifacts[*right]
                .created_at
                .cmp(&artifacts[*left].created_at)
                .then_with(|| artifacts[*left].id.cmp(&artifacts[*right].id))
        });
    }
    groups
}

fn artifact_row(index: usize, artifact: &Artifact, s: &State, k: &Kit) -> El {
    let key = artifact.key();
    let result = s.artifact_results.get(&key);
    let busy = s.deleting_artifact.as_deref() == Some(key.as_str());
    let confirming = s.artifact_delete_confirmation.as_deref() == Some(key.as_str());
    let branch = if artifact.branch.is_empty() {
        "(unknown branch)"
    } else {
        artifact.branch.as_str()
    };
    let created = if artifact.created_at.is_empty() {
        "unknown date".into()
    } else {
        time_ago_now(&artifact.created_at)
    };
    let expiry = if artifact.expired {
        "expired".into()
    } else if artifact.expires_at.is_empty() {
        "no expiry".into()
    } else {
        time_until_now(&artifact.expires_at)
    };

    let mut controls = row().items_center().gap(4.0).shrink();
    if confirming {
        controls = controls
            .child(
                Button::new(if busy { "Deleting…" } else { "Confirm" })
                    .variant(ButtonVariant::Danger)
                    .control_size(ControlSize::Small)
                    .disabled(s.deleting_artifact.is_some())
                    .on_press(move |s: &mut State, _: &mut rune::Tx| api::delete_artifact(s, index))
                    .build(k),
            )
            .child(
                Button::new("Cancel")
                    .variant(ButtonVariant::Outline)
                    .control_size(ControlSize::Small)
                    .disabled(busy)
                    .on_press(|s: &mut State, _: &mut rune::Tx| {
                        s.artifact_delete_confirmation = None;
                    })
                    .build(k),
            );
    } else {
        let confirm_key = key.clone();
        controls = controls.child(
            Button::new("Delete")
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Small)
                .disabled(s.deleting_artifact.is_some())
                .on_press(move |s: &mut State, _: &mut rune::Tx| {
                    s.artifact_delete_confirmation = Some(confirm_key.clone());
                })
                .build(k),
        );
    }

    let mut row = row()
        .w_full()
        .items_center()
        .gap(10.0)
        .py(8.0)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(badge(
            if artifact.expired {
                "expired"
            } else {
                "active"
            },
            if artifact.expired {
                k.c.text_faint
            } else {
                theme::success()
            },
            k,
        ))
        .child(
            col()
                .grow(1.0)
                .flex_basis(0.0)
                .min_w(0.0)
                .gap(2.0)
                .child(
                    text(artifact.name.clone())
                        .font(k.ty.small_medium)
                        .color(k.c.text_base)
                        .truncate(),
                )
                .child(
                    text(format!(
                        "{} · {} · {} · {}",
                        branch,
                        created,
                        expiry,
                        format_bytes(artifact.size_in_bytes)
                    ))
                    .font(k.ty.caption())
                    .color(k.c.text_faint)
                    .truncate(),
                ),
        );
    if let Some(result) = result {
        row = row.child(badge(
            if busy {
                "deleting…"
            } else if result.ok {
                "deleted"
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
    row.child(open_button(artifact.run_url.clone(), k))
        .child(controls)
}

fn retention_card(k: &Kit) -> El {
    card_children(
        vec![
            label("Artifact retention", k),
            muted(
                "Artifact deletion cannot be undone. Expired artifacts are already unavailable for download and may disappear from GitHub automatically.",
                k,
            ),
            faint(
                "Storage shown here counts active artifacts only; expired rows remain visible while GitHub still returns them.",
                k,
            ),
        ],
        k,
    )
}

pub fn view(s: &State, k: &Kit) -> El {
    let input = TextInput::new(&s.artifacts_filter)
        .label("Search artifacts")
        .placeholder("Search artifact, repository, branch, status…")
        .clear_button()
        .width(None)
        .on_edit(|s: &mut State| &mut s.artifacts_filter)
        .build(k);
    if let Some(state_view) = loading_or_error(s.artifacts_loading, &s.artifacts_error, None, k) {
        return scroll_page(vec![input, state_view, retention_card(k)]);
    }
    let artifacts = s.artifacts.as_ref().map_or(&[][..], Vec::as_slice);
    if artifacts.is_empty() {
        return scroll_page(vec![
            input,
            loading_or_error(false, "", Some("No workflow artifacts found."), k)
                .unwrap_or_else(col),
            retention_card(k),
        ]);
    }

    let query = s.artifacts_filter.text.trim().to_lowercase();
    let visible_indexes: Vec<usize> = artifacts
        .iter()
        .enumerate()
        .filter(|(_, artifact)| artifact.matches_search(&query))
        .map(|(index, _)| index)
        .collect();
    let active = visible_indexes
        .iter()
        .filter(|index| !artifacts[**index].expired)
        .count();
    let expired = visible_indexes.len().saturating_sub(active);
    let storage_bytes: u64 = visible_indexes
        .iter()
        .map(|index| &artifacts[*index])
        .filter(|artifact| !artifact.expired)
        .map(|artifact| artifact.size_in_bytes)
        .sum();
    let mut summary = format!(
        "{active} active · {expired} expired · {} active storage",
        format_bytes(storage_bytes)
    );
    if !query.is_empty() {
        summary.push_str(&format!(
            " · {} of {} shown",
            visible_indexes.len(),
            artifacts.len()
        ));
    }

    let mut children = vec![
        input,
        text(summary)
            .font(k.ty.small)
            .color(k.c.text_muted)
            .w_full()
            .wrap(),
    ];
    if visible_indexes.is_empty() {
        children.push(faint(
            format!("No artifacts match “{}”.", s.artifacts_filter.text.trim()),
            k,
        ));
    } else {
        let mut rows = Vec::new();
        for (repository, grouped) in group_artifact_indexes(artifacts, &visible_indexes) {
            rows.push(
                text(format!(
                    "{repository} · {} artifact{}",
                    grouped.len(),
                    if grouped.len() == 1 { "" } else { "s" }
                ))
                .font(k.ty.caption().tracking(0.7))
                .color(k.c.text_faint)
                .w_full()
                .truncate()
                .pt(8.0),
            );
            rows.extend(
                grouped
                    .into_iter()
                    .map(|index| artifact_row(index, &artifacts[index], s, k)),
            );
        }
        children.push(card_children(rows, k));
    }
    children.push(retention_card(k));
    scroll_page(children)
}
