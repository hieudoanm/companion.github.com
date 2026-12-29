use rune::{Color, El, col, el, row, text};
use rune_kit::{Button, ButtonVariant, ControlSize, Kit};

use super::common::{
    badge, card, card_children, faint, label, loading_or_error, meter, metric, scroll_page,
};
use crate::models::{ContributionDay, LanguageBytes, WrappedRepo, WrappedStats};
use crate::state::State;
use crate::theme;

fn contribution_color(count: u64, k: &Kit) -> Color {
    if count == 0 {
        theme::with_alpha(k.c.text_base, 0.08)
    } else if count < 3 {
        theme::with_alpha(theme::success(), 0.28)
    } else if count < 8 {
        theme::with_alpha(theme::success(), 0.58)
    } else {
        theme::success()
    }
}

fn heatmap(days: &[ContributionDay], k: &Kit) -> El {
    let weeks = days
        .chunks(7)
        .map(|week| {
            col().gap(2.0).children(
                week.iter()
                    .map(|day| {
                        el().size(9.0, 9.0)
                            .fill(contribution_color(day.count, k))
                            .radius(2.0)
                    })
                    .collect::<Vec<_>>(),
            )
        })
        .collect::<Vec<_>>();
    row().gap(2.0).children(weeks)
}

fn repo_row(repo: &WrappedRepo, index: usize, max: u64, k: &Kit) -> El {
    col()
        .w_full()
        .gap(5.0)
        .child(
            row()
                .w_full()
                .items_center()
                .gap(8.0)
                .child(
                    text(format!("#{}", index + 1))
                        .font(k.ty.mono)
                        .color(k.c.text_faint)
                        .w(28.0),
                )
                .child(
                    text(&repo.name)
                        .font(k.ty.small_medium)
                        .color(k.c.text_base)
                        .grow(1.0)
                        .truncate(),
                )
                .child(
                    text(format!("{} total · {}★", repo.total, repo.stars))
                        .font(k.ty.caption())
                        .color(k.c.text_muted),
                ),
        )
        .child(meter(
            repo.total as f32 / max.max(1) as f32,
            theme::violet(),
            k,
        ))
}

fn language_row(language: &LanguageBytes, max: u64, k: &Kit) -> El {
    col()
        .grow(1.0)
        .flex_basis(0.0)
        .min_w(0.0)
        .gap(5.0)
        .child(
            row()
                .w_full()
                .items_center()
                .child(
                    text(&language.name)
                        .font(k.ty.small_medium)
                        .color(k.c.text_base)
                        .grow(1.0)
                        .truncate(),
                )
                .child(
                    text(format!("{} KB", language.bytes / 1024))
                        .font(k.ty.mono)
                        .color(k.c.text_faint),
                ),
        )
        .child(meter(
            language.bytes as f32 / max.max(1) as f32,
            theme::cyan(),
            k,
        ))
}

fn story_card(stats: &WrappedStats, index: usize, k: &Kit) -> El {
    let best_day = stats
        .best_day
        .as_ref()
        .map(|day| format!("{} contributions on {}", day.count, day.date))
        .unwrap_or_else(|| "No best day yet".into());
    let slides = [
        (
            "Your year in code",
            stats.total_contributions.to_string(),
            format!(
                "{} active days · {} years on GitHub",
                stats.active_days, stats.years_active
            ),
            theme::accent(),
        ),
        (
            "Commit momentum",
            stats.commits.to_string(),
            format!(
                "longest streak {} days · current {}",
                stats.longest_streak, stats.current_streak
            ),
            theme::success(),
        ),
        (
            "Collaboration",
            stats.pull_requests.to_string(),
            format!(
                "{} pull requests · {} reviews · {} issues",
                stats.pull_requests, stats.reviews, stats.issues
            ),
            theme::violet(),
        ),
        (
            "Best day",
            stats
                .best_day
                .as_ref()
                .map_or(0, |day| day.count)
                .to_string(),
            best_day,
            theme::warning(),
        ),
    ];
    let slide = slides[index % slides.len()].clone();
    col()
        .w_full()
        .h(230.0)
        .padding(24.0)
        .gap(10.0)
        .fill(theme::with_alpha(slide.3, 0.10))
        .gradient(
            theme::with_alpha(slide.3, 0.18),
            theme::with_alpha(k.c.layer_01, 0.98),
        )
        .border(1.0, theme::with_alpha(slide.3, 0.25))
        .radius(16.0)
        .child(label(slide.0, k))
        .child(
            text(slide.1)
                .font(rune::TextStyle::new(48.0, 680.0))
                .color(slide.3),
        )
        .child(
            text(slide.2)
                .font(k.ty.body)
                .color(k.c.text_muted)
                .w_full()
                .wrap(),
        )
        .child(el().grow(1.0))
        .child(
            row().items_center().gap(6.0).children(
                (0..slides.len())
                    .map(|dot| {
                        el().size(6.0, 6.0)
                            .radius(3.0)
                            .fill(if dot == index % slides.len() {
                                slide.3
                            } else {
                                theme::with_alpha(k.c.text_base, 0.16)
                            })
                    })
                    .collect::<Vec<_>>(),
            ),
        )
}

pub fn view(s: &State, k: &Kit) -> El {
    if let Some(state_view) = loading_or_error(s.wrapped_loading, &s.wrapped_error, None, k) {
        return scroll_page(vec![state_view]);
    }
    let Some(stats) = &s.wrapped else {
        return scroll_page(vec![
            loading_or_error(false, "", Some("No Wrapped statistics yet."), k).unwrap_or_else(col),
        ]);
    };
    let max_repo = stats.top_repos.first().map_or(1, |repo| repo.total);
    let max_language = stats.languages.first().map_or(1, |language| language.bytes);
    let index = s.story_index;

    scroll_page(vec![
        row().w_full().items_center().gap(8.0)
            .child(
                col().grow(1.0).flex_basis(0.0).min_w(0.0).gap(3.0)
                    .child(
                        text(format!("{}'s GitHub Wrapped", stats.name.clone().unwrap_or_else(|| stats.login.clone())))
                            .font(rune::TextStyle::new(24.0, 620.0).lh(28.0))
                            .color(k.c.text_base)
                            .truncate(),
                    )
                    .child(
                        text(format!("@{} · {} followers · {} following", stats.login, stats.followers, stats.following))
                            .font(k.ty.small)
                            .color(k.c.text_muted)
                            .truncate(),
                    ),
            )
            .child(el().grow(1.0))
            .child(
                Button::new("‹")
                    .variant(ButtonVariant::Outline)
                    .control_size(ControlSize::Small)
                    .on_press(|s: &mut State| s.story_index = s.story_index.saturating_sub(1))
                    .build(k),
            )
            .child(
                Button::new("›")
                    .variant(ButtonVariant::Outline)
                    .control_size(ControlSize::Small)
                    .on_press(|s: &mut State| s.story_index = s.story_index.wrapping_add(1))
                    .build(k),
            ),
        story_card(stats, index, k),
        row().w_full().gap(12.0)
            .child(metric("Contributions", stats.total_contributions.to_string(), format!("{} active days", stats.active_days), theme::success(), k))
            .child(metric("Commits", stats.commits.to_string(), format!("{} merged PRs", stats.merged_prs), theme::info(), k))
            .child(metric("Reviews", stats.reviews.to_string(), format!("{} issues", stats.issues), theme::violet(), k))
            .child(metric("Streak", format!("{} days", stats.longest_streak), format!("current {} days", stats.current_streak), theme::warning(), k)),
        card_children(
            std::iter::once(label("Contribution heatmap", k))
                .chain(std::iter::once(heatmap(&stats.days, k)))
                .chain(std::iter::once(faint("Less → more contributions", k)))
                .collect(),
            k,
        ),
        card_children(
            std::iter::once(label("Highlights", k))
                .chain(stats.badges.iter().take(6).map(|copy| badge(copy, theme::success(), k)))
                .collect(),
            k,
        ),
        row().w_full().gap(12.0)
            .child(card_children(
                std::iter::once(label("Top repositories", k))
                    .chain(stats.top_repos.iter().take(8).enumerate().map(|(index, repo)| repo_row(repo, index, max_repo, k)))
                    .collect(),
                k,
            ).grow(1.0).flex_basis(0.0).min_w(0.0))
            .child(card_children(
                std::iter::once(label("Languages", k))
                    .chain(stats.languages.iter().take(8).map(|language| language_row(language, max_language, k)))
                    .collect(),
                k,
            ).grow(1.0).flex_basis(0.0).min_w(0.0)),
        card(
            col().w_full().gap(6.0)
                .child(label("Identity", k))
                .child(faint(
                    format!(
                        "{} repositories · {} gists · {} repos contributed to · {} created this period",
                        stats.repo_count, stats.gists, stats.contributed_repo_count, stats.repos_created
                    ),
                    k,
                )),
            k,
        ),
    ])
}
