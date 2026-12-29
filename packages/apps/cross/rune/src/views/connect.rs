use rune::{Align, Color, col, el, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize, Field, Kit, TextInput};

use crate::api;
use crate::state::State;
use crate::theme;

fn logo(k: &Kit) -> rune::El {
    col()
        .size(44.0, 44.0)
        .center()
        .radius(11.0)
        .fill(theme::accent())
        .gradient(theme::accent_hot(), theme::accent())
        .child(text("GH").font(k.ty.ui_medium).color(Color::WHITE))
}

pub fn view(s: &State, k: &Kit) -> rune::El {
    let token = TextInput::new(&s.token_input)
        .label("GitHub token")
        .placeholder("github_pat_… or ghp_…")
        .width(None)
        .secure()
        .on_edit(|s: &mut State| &mut s.token_input)
        .on_submit(|s: &mut State, _| api::connect(s))
        .build(k);

    let mut form = col()
        .w(430.0)
        .px(26.0)
        .py(26.0)
        .gap(15.0)
        .fill(k.c.layer_01)
        .border(1.0, k.c.border_muted)
        .radius(16.0)
        .child(
            row().gap(12.0).items_center().child(logo(k)).child(
                col()
                    .gap(2.0)
                    .child(text("GitHub Companion").font(k.ty.body_medium).color(k.c.text_base))
                    .child(
                        text("Your GitHub workspace, local-first")
                            .font(k.ty.small)
                            .color(k.c.text_muted),
                    ),
            ),
        )
        .child(
            text("Dashboards, pull requests, issues, Actions, artifacts, releases, Wrapped, and following — powered directly by the GitHub API with no backend, analytics, or telemetry.")
                .font(k.ty.small)
                .color(k.c.text_muted)
                .w_full()
                .wrap(),
        )
        .child(Field::new().label("Personal access token").control(token).build(k))
        .child(
            Button::new(if s.validating { "Validating…" } else { "Connect" })
                .variant(ButtonVariant::Submit)
                .disabled(s.validating)
                .on_press(|s: &mut State, _: &mut rune::Tx| api::connect(s))
                .build(k)
                .w_full(),
        );

    if !s.connect_error.is_empty() {
        form = form.child(
            text(&s.connect_error)
                .font(k.ty.caption())
                .color(theme::danger())
                .w_full()
                .wrap()
                .align(Align::Center),
        );
    }
    form = form.child(
        text("The token is kept only in memory for this app session. Set GITHUB_TOKEN or GH_TOKEN to skip this screen.")
            .font(k.ty.caption())
            .color(k.c.text_faint)
            .w_full()
            .wrap()
            .align(Align::Center),
    );

    let theme_toggle = Button::new(s.theme.label())
        .variant(ButtonVariant::Outline)
        .control_size(ControlSize::Small)
        .on_press(|s: &mut State| s.theme = s.theme.cycle())
        .build(k);

    col()
        .w_full()
        .h_full()
        .fill(k.c.page)
        .child(
            row()
                .w_full()
                .px(16.0)
                .pt(12.0)
                .child(el().grow(1.0))
                .child(theme_toggle),
        )
        .child(el().grow(1.0).center().child(form))
}
