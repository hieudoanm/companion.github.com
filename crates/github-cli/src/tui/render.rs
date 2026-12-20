use ratatui::layout::{Constraint, Direction, Layout, Rect};
use ratatui::style::{Color, Modifier, Style};
use ratatui::text::{Line, Span};
use ratatui::widgets::{Block, Borders, Paragraph, Row, Table};

use crate::util::{ci_label, repo_ci, truncate};

use super::{App, Tab};

pub(super) fn draw(f: &mut ratatui::Frame, app: &App) {
    let area = f.area();
    let chunks = Layout::default()
        .direction(Direction::Vertical)
        .constraints([
            Constraint::Length(1),
            Constraint::Min(1),
            Constraint::Length(2),
        ])
        .split(area);

    // Header / tab bar
    let tabs = ["Repos", "Pulls"];
    let active = match app.tab {
        Tab::Repos => 0,
        Tab::Pulls => 1,
    };
    let mut spans = Vec::new();
    for (i, t) in tabs.iter().enumerate() {
        let style = if i == active {
            Style::default()
                .fg(Color::Cyan)
                .add_modifier(Modifier::BOLD)
        } else {
            Style::default().fg(Color::DarkGray)
        };
        if i > 0 {
            spans.push(Span::raw("  |  "));
        }
        spans.push(Span::styled(*t, style));
    }
    let mut header_spans = vec![Span::styled(
        "github ",
        Style::default().add_modifier(Modifier::BOLD),
    )];
    header_spans.append(&mut spans);
    header_spans.push(Span::styled(
        "    j/k move · Tab switch · r refresh · q quit",
        Style::default().fg(Color::DarkGray),
    ));
    let header = Line::from(header_spans);
    f.render_widget(Paragraph::new(header), chunks[0]);

    // Body
    let body = chunks[1];
    match app.tab {
        Tab::Repos => draw_repos(f, body, app),
        Tab::Pulls => draw_pulls(f, body, app),
    }

    // Footer
    let mut foot = Vec::new();
    if let Some((repo, num)) = &app.confirm {
        foot.push(Line::styled(
            format!("Squash-merge {repo}#{num}? y/n"),
            Style::default()
                .fg(Color::Yellow)
                .add_modifier(Modifier::BOLD),
        ));
    }
    if !app.status.is_empty() {
        foot.push(Line::from(Span::styled(
            app.status.clone(),
            Style::default().fg(Color::DarkGray),
        )));
    }
    if matches!(app.tab, Tab::Pulls) {
        foot.push(Line::from(Span::styled(
            format!(
                "m merge · n/p page {} · {} PRs",
                app.page + 1,
                app.pulls.len()
            ),
            Style::default().fg(Color::DarkGray),
        )));
    }
    f.render_widget(Paragraph::new(foot), chunks[2]);
}

fn draw_repos(f: &mut ratatui::Frame, area: Rect, app: &App) {
    if app.loading && app.repos.is_empty() {
        f.render_widget(Paragraph::new("loading…"), area);
        return;
    }
    let rows: Vec<Row> = app
        .repos
        .iter()
        .enumerate()
        .map(|(i, r)| {
            let sel = i == app.cursor;
            let style = if sel {
                Style::default().bg(Color::DarkGray)
            } else {
                Style::default()
            };
            Row::new(vec![
                r.name_with_owner.clone(),
                format!("{}", r.stars),
                format!("{}", r.forks),
                format!("{}", r.issues.total),
                format!("{}", r.pull_requests.total),
                ci_label(repo_ci(r)).to_string(),
            ])
            .style(style)
        })
        .collect();
    let widths = [
        Constraint::Length(38),
        Constraint::Length(7),
        Constraint::Length(7),
        Constraint::Length(8),
        Constraint::Length(6),
        Constraint::Length(8),
    ];
    let table = Table::new(rows, widths)
        .header(
            Row::new(vec!["repo", "stars", "forks", "issues", "prs", "ci"])
                .style(Style::default().add_modifier(Modifier::BOLD)),
        )
        .block(Block::default().borders(Borders::ALL).title("Repositories"));
    f.render_widget(table, area);
}

fn draw_pulls(f: &mut ratatui::Frame, area: Rect, app: &App) {
    if app.loading && app.pulls.is_empty() {
        f.render_widget(Paragraph::new("loading…"), area);
        return;
    }
    let rows: Vec<Row> = app
        .pulls
        .iter()
        .enumerate()
        .map(|(i, p)| {
            let sel = i == app.cursor;
            let style = if sel {
                Style::default().bg(Color::DarkGray)
            } else {
                Style::default()
            };
            let mergeable = if p.mergeable == "MERGEABLE" && !p.is_draft {
                "ok"
            } else {
                "--"
            };
            Row::new(vec![
                format!("{}#{}", p.repository.name_with_owner, p.number),
                truncate(&p.title, 52),
                ci_label(p.ci_state()).to_string(),
                format!("{}→{}", p.head_ref, p.base_ref),
                mergeable.to_string(),
            ])
            .style(style)
        })
        .collect();
    let table = Table::new(
        rows,
        [
            Constraint::Length(30),
            Constraint::Length(54),
            Constraint::Length(8),
            Constraint::Length(28),
            Constraint::Length(5),
        ],
    )
    .header(
        Row::new(vec!["pr", "title", "ci", "branches", "merge"])
            .style(Style::default().add_modifier(Modifier::BOLD)),
    )
    .block(
        Block::default()
            .borders(Borders::ALL)
            .title("Pull requests"),
    );
    f.render_widget(table, area);
}
