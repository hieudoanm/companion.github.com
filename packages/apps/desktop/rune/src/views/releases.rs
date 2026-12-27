use rune::{El, col, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize, Kit, TextInput};

use super::common::{
    badge, card_children, faint, label, loading_or_error, muted, open_button, scroll_page,
};
use crate::api;
use crate::models::{Release, format_bytes, time_ago_now};
use crate::state::State;
use crate::theme;

fn release_row(index: usize, release: &Release, s: &State, k: &Kit) -> El {
    let key = release.key();
    let result = s.release_results.get(&key);
    let busy = s.deleting_release.as_deref() == Some(key.as_str());
    let confirming = s.release_delete_confirmation.as_deref() == Some(key.as_str());
    let target = if release.target_commitish.is_empty() {
        "(unknown target)"
    } else {
        release.target_commitish.as_str()
    };
    let published = if release.sort_timestamp().is_empty() {
        "unknown date".into()
    } else {
        time_ago_now(release.sort_timestamp())
    };

    let mut controls = row().items_center().gap(4.0).shrink();
    if confirming {
        controls = controls
            .child(
                Button::new(if busy { "Deleting…" } else { "Confirm" })
                    .variant(ButtonVariant::Danger)
                    .control_size(ControlSize::Small)
                    .disabled(s.deleting_release.is_some())
                    .on_press(move |s: &mut State, _: &mut rune::Tx| api::delete_release(s, index))
                    .build(k),
            )
            .child(
                Button::new("Cancel")
                    .variant(ButtonVariant::Outline)
                    .control_size(ControlSize::Small)
                    .disabled(busy)
                    .on_press(|s: &mut State, _: &mut rune::Tx| {
                        s.release_delete_confirmation = None;
                    })
                    .build(k),
            );
    } else {
        let confirm_key = key.clone();
        controls = controls.child(
            Button::new("Delete")
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Small)
                .disabled(s.deleting_release.is_some())
                .on_press(move |s: &mut State, _: &mut rune::Tx| {
                    s.release_delete_confirmation = Some(confirm_key.clone());
                })
                .build(k),
        );
    }

    let status = release.status();
    let mut row = row()
        .w_full()
        .items_center()
        .gap(10.0)
        .py(8.0)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(badge(
            status,
            if release.draft {
                k.c.text_faint
            } else if release.prerelease {
                theme::warning()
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
                    text(format!("{} · {}", release.repo, release.title()))
                        .font(k.ty.small_medium)
                        .color(k.c.text_base)
                        .truncate(),
                )
                .child(
                    text(format!(
                        "{} · {} · {} · {} assets · {} · {} downloads",
                        target,
                        release.tag_name,
                        published,
                        release.asset_count,
                        format_bytes(release.asset_bytes),
                        release.download_count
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
    row.child(open_button(release.url.clone(), k))
        .child(controls)
}

fn deletion_card(k: &Kit) -> El {
    card_children(
        vec![
            label("Release deletion", k),
            muted(
                "Deleting a release removes the release and its downloadable assets. The Git tag remains in the repository and can be used to create a new release later.",
                k,
            ),
            faint(
                "Release deletion cannot be undone; download counts and attached binaries must be recreated if the release is published again.",
                k,
            ),
        ],
        k,
    )
}

pub fn view(s: &State, k: &Kit) -> El {
    let input = TextInput::new(&s.releases_filter)
        .label("Search releases")
        .placeholder("Search release, repository, tag, status…")
        .clear_button()
        .width(None)
        .on_edit(|s: &mut State| &mut s.releases_filter)
        .build(k);
    if let Some(state_view) = loading_or_error(s.releases_loading, &s.releases_error, None, k) {
        return scroll_page(vec![input, state_view, deletion_card(k)]);
    }
    let releases = s.releases.as_ref().map_or(&[][..], Vec::as_slice);
    if releases.is_empty() {
        return scroll_page(vec![
            input,
            loading_or_error(false, "", Some("No releases found."), k).unwrap_or_else(col),
            deletion_card(k),
        ]);
    }

    let query = s.releases_filter.text.trim().to_lowercase();
    let visible_indexes: Vec<usize> = releases
        .iter()
        .enumerate()
        .filter(|(_, release)| release.matches_search(&query))
        .map(|(index, _)| index)
        .collect();
    let drafts = visible_indexes
        .iter()
        .filter(|index| releases[**index].draft)
        .count();
    let prereleases = visible_indexes
        .iter()
        .filter(|index| releases[**index].prerelease)
        .count();
    let asset_count: u64 = visible_indexes
        .iter()
        .map(|index| releases[*index].asset_count)
        .sum();
    let asset_bytes: u64 = visible_indexes
        .iter()
        .map(|index| releases[*index].asset_bytes)
        .sum();
    let mut summary = format!(
        "{} releases · {drafts} drafts · {prereleases} prereleases · {asset_count} assets · {} in assets",
        visible_indexes.len(),
        format_bytes(asset_bytes)
    );
    if !query.is_empty() {
        summary.push_str(&format!(
            " · {} of {} shown",
            visible_indexes.len(),
            releases.len()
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
            format!("No releases match “{}”.", s.releases_filter.text.trim()),
            k,
        ));
    } else {
        children.push(card_children(
            visible_indexes
                .into_iter()
                .map(|index| release_row(index, &releases[index], s, k))
                .collect(),
            k,
        ));
    }
    children.push(deletion_card(k));
    scroll_page(children)
}
