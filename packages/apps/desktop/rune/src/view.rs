use rune::{El, col, el, row, text};
use rune_kit::shell::{Sidebar, SidebarRow, SidebarSection};
use rune_kit::{Button, ButtonVariant, ControlSize, Kit};

use crate::api;
use crate::state::{Screen, State, View};
use crate::theme;
use crate::views::{
    actions, artifacts, connect, cron, dashboard, following, issues, overview, pulls, releases,
    wrapped,
};

fn nav_row(view: View, label: &'static str, current: View, k: &Kit) -> El {
    SidebarRow::new(label)
        .selected(current == view)
        .on_select(move |s: &mut State, _: &mut rune::Tx| s.view = view)
        .build(k)
        .key(format!("nav-{label}"))
}

fn nav_section(
    title: &'static str,
    items: &[(View, &'static str)],
    current: View,
    k: &Kit,
) -> SidebarSection {
    SidebarSection::new(title).rows(
        items
            .iter()
            .map(|(view, label)| nav_row(*view, label, current, k)),
    )
}

fn sidebar(s: &State, k: &Kit) -> El {
    let workspace = [
        (View::Overview, "Overview"),
        (View::Repositories, "Repositories"),
        (View::PullRequests, "Pull requests"),
        (View::Issues, "Issues"),
        (View::Actions, "Actions"),
        (View::Artifacts, "Artifacts"),
        (View::Releases, "Releases"),
        (View::Cron, "Cron"),
    ];
    let insights = [(View::Wrapped, "Wrapped"), (View::Following, "Following")];
    Sidebar::new()
        .label("GitHub Companion navigation")
        .inset(8.0)
        .row_gap(1.0)
        .header_padding(28.0, 8.0)
        .header(
            row()
                .w_full()
                .items_center()
                .gap(9.0)
                .child(
                    col()
                        .size(28.0, 28.0)
                        .center()
                        .radius(7.0)
                        .fill(theme::accent())
                        .child(text("GH").font(k.ty.small_medium).color(rune::Color::WHITE)),
                )
                .child(
                    col()
                        .grow(1.0)
                        .flex_basis(0.0)
                        .min_w(0.0)
                        .gap(1.0)
                        .children([
                            text("GitHub Companion")
                                .font(k.ty.ui_medium)
                                .color(k.c.text_base)
                                .truncate(),
                            text(format!("@{}", s.viewer_login))
                                .font(k.ty.caption())
                                .color(k.c.text_faint)
                                .truncate(),
                        ]),
                ),
        )
        .section(nav_section("Workspace", &workspace, s.view, k))
        .child(
            col()
                .key("nav-divider-workspace-insights")
                .w_full()
                .py(5.0)
                .child(el().h(1.0).w_full().fill(k.c.border_muted)),
        )
        .section(nav_section("Insights", &insights, s.view, k))
        .footer(
            col()
                .w_full()
                .gap(7.0)
                .child(
                    row().w_full().items_center().children([
                        el().size(7.0, 7.0).radius(4.0).fill(theme::success()),
                        text("Connected")
                            .font(k.ty.caption())
                            .color(k.c.text_muted)
                            .pl(6.0),
                        el().grow(1.0),
                    ]),
                )
                .child(
                    Button::new("Sign out")
                        .variant(ButtonVariant::Outline)
                        .control_size(ControlSize::Small)
                        .on_press(|s: &mut State| s.reset_token())
                        .build(k)
                        .w_full(),
                ),
        )
        .build(k)
}

fn content(s: &State, k: &Kit) -> El {
    match s.view {
        View::Overview => overview::view(s, k),
        View::Repositories => dashboard::view(s, k),
        View::PullRequests => pulls::view(s, k),
        View::Issues => issues::view(s, k),
        View::Actions => actions::view(s, k),
        View::Artifacts => artifacts::view(s, k),
        View::Releases => releases::view(s, k),
        View::Cron => cron::view(s, k),
        View::Wrapped => wrapped::view(s, k),
        View::Following => following::view(s, k),
    }
}

fn notice_bar(notice: &str, k: &Kit) -> El {
    if notice.is_empty() {
        return el().h(0.0);
    }
    text(notice)
        .font(k.ty.caption())
        .color(k.c.text_faint)
        .truncate()
}

fn shell(s: &State, k: &Kit) -> El {
    let loading = s.validating
        || s.repos_loading
        || s.pulls_loading
        || s.issues_loading
        || s.actions_loading
        || s.artifacts_loading
        || s.releases_loading
        || s.wrapped_loading;
    let header = row()
        .w_full()
        .h(51.0)
        .px(16.0)
        .items_center()
        .gap(10.0)
        .fill(k.c.layer_01)
        .border_sides([0.0, 0.0, 1.0, 0.0], k.c.border_muted)
        .child(
            text(s.view.title())
                .font(k.ty.body_medium)
                .color(k.c.text_base),
        )
        .child(el().grow(1.0))
        .child(
            Button::new(s.theme.label())
                .variant(ButtonVariant::Outline)
                .control_size(ControlSize::Small)
                .on_press(|s: &mut State| s.theme = s.theme.cycle())
                .build(k),
        )
        .child(
            text(if loading { "Syncing" } else { "Live" })
                .font(k.ty.caption())
                .color(if loading {
                    theme::warning()
                } else {
                    theme::success()
                }),
        )
        .child(
            Button::new("Refresh")
                .control_size(ControlSize::Small)
                .on_press(|s: &mut State| api::refresh_current(s))
                .build(k),
        );

    row()
        .w_full()
        .h_full()
        .fill(k.c.page)
        .child(
            el().w(232.0)
                .h_full()
                .fill(k.c.bg_deep)
                .border_sides([0.0, 1.0, 0.0, 0.0], k.c.border_muted)
                .child(sidebar(s, k)),
        )
        .child(
            col()
                .grow(1.0)
                .h_full()
                .min_w(0.0)
                .child(header)
                .child(col().grow(1.0).min_h(0.0).child(content(s, k)))
                .child(el().px(16.0).py(4.0).child(notice_bar(&s.notice, k))),
        )
}

pub fn view(s: &State, k: &Kit) -> El {
    match s.screen {
        Screen::Connect => connect::view(s, k),
        Screen::Main => shell(s, k),
    }
}
