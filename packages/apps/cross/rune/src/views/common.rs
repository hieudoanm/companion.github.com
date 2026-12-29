use rune::{Align, Color, El, ScrollSpec, col, el, row, text};
use rune_kit::{Button, ControlSize, Kit};

use crate::theme;

pub fn card(child: El, k: &Kit) -> El {
    col()
        .w_full()
        .padding(14.0)
        .gap(10.0)
        .fill(k.c.layer_01)
        .border(1.0, k.c.border_muted)
        .radius(12.0)
        .child(child)
}

pub fn card_children(children: Vec<El>, k: &Kit) -> El {
    card(col().w_full().gap(10.0).children(children), k)
}

pub fn scroll_page(children: Vec<El>) -> El {
    col()
        .w_full()
        .h_full()
        .min_h(0.0)
        .scroll(ScrollSpec {
            stick_bottom: false,
        })
        .child(
            col()
                .w_full()
                .px(18.0)
                .py(18.0)
                .gap(14.0)
                .children(children),
        )
}

pub fn label(copy: impl Into<String>, k: &Kit) -> El {
    text(copy.into().to_uppercase())
        .font(k.ty.caption().tracking(0.7))
        .color(k.c.text_faint)
        .truncate()
}

pub fn muted(copy: impl Into<String>, k: &Kit) -> El {
    text(copy.into())
        .font(k.ty.small)
        .color(k.c.text_muted)
        .w_full()
        .wrap()
}

pub fn faint(copy: impl Into<String>, k: &Kit) -> El {
    text(copy.into())
        .font(k.ty.caption())
        .color(k.c.text_faint)
        .w_full()
        .wrap()
}

pub fn badge(copy: impl Into<String>, color: Color, k: &Kit) -> El {
    row()
        .items_center()
        .max_w_full()
        .shrink()
        .px(7.0)
        .py(3.0)
        .radius(999.0)
        .fill(theme::with_alpha(color, 0.13))
        .border(1.0, theme::with_alpha(color, 0.32))
        .child(
            text(copy.into())
                .font(k.ty.caption())
                .color(color)
                .truncate(),
        )
}

pub fn ci_color(state: Option<&str>, k: &Kit) -> Color {
    match state {
        Some("SUCCESS") => theme::success(),
        Some("FAILURE" | "ERROR") => theme::danger(),
        Some("PENDING" | "EXPECTED" | "ACTION_REQUIRED") => theme::warning(),
        Some(_) => theme::info(),
        None => k.c.text_faint,
    }
}

pub fn ci_badge(state: Option<&str>, k: &Kit) -> El {
    let label = match state {
        Some("SUCCESS") => "CI ✓",
        Some("FAILURE" | "ERROR") => "CI ✗",
        Some("PENDING" | "EXPECTED") => "CI …",
        Some("ACTION_REQUIRED") => "CI !",
        Some(other) => other,
        None => "CI —",
    };
    badge(label, ci_color(state, k), k)
}

pub fn status_badge(status: &str, k: &Kit) -> El {
    let (copy, color) = match status {
        "in_progress" => ("running", theme::info()),
        "queued" | "waiting" | "requested" | "pending" => (status, theme::warning()),
        _ => (status, k.c.text_faint),
    };
    badge(copy, color, k)
}

pub fn metric(
    label_text: &'static str,
    value: impl Into<String>,
    detail: impl Into<String>,
    color: Color,
    k: &Kit,
) -> El {
    card(
        col()
            .w_full()
            .gap(5.0)
            .child(label(label_text, k))
            .child(
                text(value.into())
                    .font(k.ty.body_medium)
                    .color(color)
                    .truncate(),
            )
            .child(faint(detail.into(), k)),
        k,
    )
    .grow(1.0)
    .flex_basis(0.0)
    .min_w(0.0)
}

pub fn open_button(url: String, k: &Kit) -> El {
    Button::new("Open")
        .control_size(ControlSize::Small)
        .disabled(url.is_empty())
        .on_press(move |_s: &mut crate::state::State, tx: &mut rune::Tx| {
            let _ = tx.open_url(&url);
        })
        .build(k)
}

pub fn loading_or_error(loading: bool, error: &str, empty: Option<&str>, k: &Kit) -> Option<El> {
    if loading {
        return Some(card_children(
            vec![
                muted("Loading GitHub data…", k),
                faint("Requests run off the UI thread.", k),
            ],
            k,
        ));
    }
    if !error.is_empty() {
        return Some(card_children(
            vec![
                badge("Error", theme::danger(), k),
                text(error)
                    .font(k.ty.small)
                    .color(theme::danger())
                    .w_full()
                    .wrap(),
            ],
            k,
        ));
    }
    empty.map(|copy| {
        col().w_full().py(24.0).center().child(
            text(copy)
                .font(k.ty.small)
                .color(k.c.text_faint)
                .w_full()
                .wrap()
                .align(Align::Center),
        )
    })
}

pub fn table_header(columns: &[(&'static str, f32)], k: &Kit) -> El {
    row().w_full().items_center().gap(10.0).children(
        columns
            .iter()
            .map(|(copy, width)| {
                text(*copy)
                    .font(k.ty.caption().tracking(0.5))
                    .color(k.c.text_faint)
                    .w(*width)
                    .truncate()
            })
            .collect::<Vec<_>>(),
    )
}

pub fn cell(copy: impl Into<String>, width: f32, k: &Kit) -> El {
    text(copy.into())
        .font(k.ty.small)
        .color(k.c.text_base)
        .w(width)
        .truncate()
}

pub fn right_cell(copy: impl Into<String>, width: f32, k: &Kit) -> El {
    text(copy.into())
        .font(k.ty.mono)
        .color(k.c.text_muted)
        .w(width)
        .align(Align::End)
        .truncate()
}

pub fn meter(value: f32, color: Color, k: &Kit) -> El {
    let value = value.clamp(0.0, 1.0);
    el().w_full()
        .h(6.0)
        .fill(theme::with_alpha(k.c.text_base, 0.08))
        .radius(3.0)
        .clip_rounded(3.0)
        .child(
            el().absolute(0.0, 0.0)
                .w_frac(value)
                .h_full()
                .fill(color)
                .radius(3.0),
        )
}

pub fn spacer(width: f32) -> El {
    el().w(width)
}
