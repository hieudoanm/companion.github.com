use rune::{Color, El, col, row, text};
use rune_kit::{Kit, TextInput};

use super::common::{badge, card_children, faint, open_button, scroll_page};
use crate::data::{FollowingEntry, following_categories, following_entries};
use crate::state::State;
use crate::theme;

fn category_color(category: &str) -> Color {
    match category {
        "AI & Machine Learning" => theme::violet(),
        "Developer Tools" | "DevOps & Infrastructure" => theme::info(),
        "Open Source" | "Programming Languages" => theme::success(),
        "Security" => theme::danger(),
        "Data" | "Databases" => theme::warning(),
        "Web Development" => theme::cyan(),
        _ => theme::accent(),
    }
}

fn matches(entry: &FollowingEntry, query: &str) -> bool {
    if query.is_empty() {
        return true;
    }
    [
        entry.username.as_str(),
        entry.name.as_str(),
        entry.description.as_str(),
        entry.category.as_str(),
        entry.subcategory.as_str(),
        entry.kind.as_str(),
    ]
    .iter()
    .any(|part| part.to_lowercase().contains(query))
}

fn entry_row(entry: &FollowingEntry, k: &Kit) -> El {
    let name = if entry.name.is_empty() {
        &entry.username
    } else {
        &entry.name
    };
    row()
        .w_full()
        .items_center()
        .gap(10.0)
        .py(8.0)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(
            col()
                .size(34.0, 34.0)
                .center()
                .radius(9.0)
                .fill(theme::with_alpha(category_color(&entry.category), 0.13))
                .child(
                    text(
                        name.chars()
                            .next()
                            .unwrap_or('?')
                            .to_uppercase()
                            .to_string(),
                    )
                    .font(k.ty.small_medium)
                    .color(category_color(&entry.category)),
                ),
        )
        .child(
            col()
                .grow(1.0)
                .flex_basis(0.0)
                .min_w(0.0)
                .gap(2.0)
                .child(
                    text(format!("{name} · @{}", entry.username))
                        .font(k.ty.small_medium)
                        .color(k.c.text_base)
                        .truncate(),
                )
                .child(
                    text(if entry.description.is_empty() {
                        format!("{} · {}", entry.kind, entry.subcategory)
                    } else {
                        entry.description.clone()
                    })
                    .font(k.ty.caption())
                    .color(k.c.text_muted)
                    .truncate(),
                ),
        )
        .child(badge(&entry.category, category_color(&entry.category), k))
        .child(open_button(entry.link.clone(), k))
}

pub fn view(s: &State, k: &Kit) -> El {
    let input = TextInput::new(&s.following_filter)
        .placeholder("Filter people, organizations, categories…")
        .clear_button()
        .width(None)
        .on_edit(|s: &mut State| &mut s.following_filter)
        .build(k);
    let query = s.following_filter.text.trim().to_lowercase();
    let entries = following_entries();
    let filtered: Vec<_> = entries
        .iter()
        .filter(|entry| matches(entry, &query))
        .collect();
    let categories = following_categories(entries)
        .into_iter()
        .take(8)
        .map(|(category, count)| {
            badge(
                format!("{category} · {count}"),
                category_color(&category),
                k,
            )
        })
        .collect::<Vec<_>>();

    let mut rows = Vec::new();
    rows.push(
        row()
            .w_full()
            .items_center()
            .gap(5.0)
            .flex_wrap()
            .children(categories),
    );
    if filtered.is_empty() {
        rows.push(
            col().w_full().py(24.0).center().child(
                text("No matching entries.")
                    .font(k.ty.small)
                    .color(k.c.text_faint),
            ),
        );
    } else {
        rows.extend(filtered.iter().take(160).map(|entry| entry_row(entry, k)));
        if filtered.len() > 160 {
            rows.push(faint(
                format!(
                    "Showing 160 of {} matching entries; refine the filter.",
                    filtered.len()
                ),
                k,
            ));
        }
    }

    scroll_page(vec![
        input,
        text(format!(
            "{} followed users and organizations · static categorized directory",
            entries.len()
        ))
        .font(k.ty.small)
        .color(k.c.text_muted),
        card_children(rows, k),
    ])
}
