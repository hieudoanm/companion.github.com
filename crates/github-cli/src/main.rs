use std::path::PathBuf;

use anyhow::{Context, Result};
use clap::{Parser, Subcommand, ValueEnum};
use crossterm::event::{self, Event, KeyCode, KeyEventKind};
use dialoguer::{Confirm, Select};
use github_core::client::Client;
use github_core::langs;
use github_core::models::{Pull, Repo};
use github_core::{pulls, repos, templates, token};
use ratatui::Terminal;
use ratatui::backend::CrosstermBackend;
use ratatui::layout::{Constraint, Direction, Layout, Rect};
use ratatui::style::{Color, Modifier, Style};
use ratatui::text::{Line, Span};
use ratatui::widgets::{Block, Borders, Paragraph, Row, Table};

#[derive(Parser)]
#[command(name = "github", version, about = "github.com companion CLI")]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    /// Interactive dashboard TUI (repos + PRs with squash-merge)
    Dashboard,
    /// List your repos: stars, forks, issues, PRs, CI
    Repos,
    /// List open PRs across your repos
    Pulls,
    /// Squash-merge a pull request: OWNER/REPO NUMBER
    Merge { repo: String, number: u64 },
    /// Generate LICENSE / .gitignore / CODE_OF_CONDUCT.md via picker
    Docs {
        /// Skip the kind picker and go straight to this type
        #[arg(long, value_enum)]
        kind: Option<DocKindArg>,
    },
    /// Generate a languages-usage SVG bar for a repo
    Languages {
        /// owner/repo (default: current git repo's GitHub remote)
        repo: Option<String>,
        /// Output path (default: github-languages.svg)
        #[arg(short, long)]
        out: Option<PathBuf>,
    },
}

#[derive(Clone, Copy, ValueEnum)]
enum DocKindArg {
    License,
    Gitignore,
    #[value(name = "code-of-conduct")]
    CodeOfConduct,
}

impl From<DocKindArg> for templates::DocKind {
    fn from(k: DocKindArg) -> Self {
        match k {
            DocKindArg::License => Self::License,
            DocKindArg::Gitignore => Self::Gitignore,
            DocKindArg::CodeOfConduct => Self::CodeOfConduct,
        }
    }
}

#[tokio::main]
async fn main() -> Result<()> {
    let cli = Cli::parse();
    match cli.command {
        Command::Dashboard => dashboard().await,
        Command::Repos => {
            let client = authed_client()?;
            for r in repos::list_repos(&client).await? {
                println!(
                    "{:40} ★{:>5}  forks:{:<4} issues:{:<4} prs:{:<3} ci:{}",
                    r.name_with_owner,
                    r.stars,
                    r.forks,
                    r.issues.total,
                    r.pull_requests.total,
                    ci_label(repo_ci(&r)),
                );
            }
            Ok(())
        }
        Command::Pulls => {
            let client = authed_client()?;
            let page = pulls::search_pulls(&client, None).await?;
            print_pulls(&page.pulls);
            Ok(())
        }
        Command::Merge { repo, number } => {
            let client = authed_client()?;
            pulls::merge_pull(&client, &repo, number).await?;
            println!("merged {repo}#{number}");
            Ok(())
        }
        Command::Docs { kind } => docs(kind.map(Into::into)).await,
        Command::Languages { repo, out } => {
            let repo = match repo {
                Some(r) => r,
                None => detect_repo()?,
            };
            let client = match token::resolve_token() {
                Ok(t) => Client::new(t)?,
                Err(_) => Client::anonymous()?,
            };
            let bytes = pulls::repo_languages(&client, &repo).await?;
            let svg = langs::bytes_to_svg(&repo, &bytes)?;
            let path = out.unwrap_or_else(|| PathBuf::from("github-languages.svg"));
            std::fs::write(&path, svg).with_context(|| format!("write {}", path.display()))?;
            println!("wrote {}", path.display());
            Ok(())
        }
    }
}

fn authed_client() -> Result<Client> {
    Client::new(token::resolve_token()?)
}

fn repo_ci(r: &Repo) -> Option<&str> {
    r.default_branch_ref
        .as_ref()
        .and_then(|b| b.target.status_check_rollup.as_ref())
        .map(|s| s.state.as_str())
}

fn ci_label(state: Option<&str>) -> &'static str {
    match state {
        Some("SUCCESS") => "green",
        Some("FAILURE") | Some("ERROR") => "red",
        Some("PENDING") | Some("EXPECTED") => "pending",
        _ => "—",
    }
}

fn print_pulls(list: &[Pull]) {
    for p in list {
        println!(
            "{}#{:<4} {:60} ci:{} {} -> {}{}",
            p.repository.name_with_owner,
            p.number,
            truncate(&p.title, 60),
            ci_label(p.ci_state()),
            p.head_ref,
            p.base_ref,
            if p.is_draft { " [draft]" } else { "" },
        );
    }
}

fn truncate(s: &str, n: usize) -> String {
    if s.chars().count() <= n {
        s.to_string()
    } else {
        format!(
            "{}…",
            s.chars().take(n.saturating_sub(1)).collect::<String>()
        )
    }
}

/// Parse owner/repo from a github.com git remote URL.
fn detect_repo() -> Result<String> {
    let out = std::process::Command::new("git")
        .args(["remote", "get-url", "origin"])
        .output()
        .context("not a git repo (or no origin remote)")?;
    let url = String::from_utf8_lossy(&out.stdout);
    let url = url.trim();
    let repo = url
        .strip_prefix("git@github.com:")
        .or_else(|| url.strip_prefix("https://github.com/"))
        .or_else(|| url.strip_prefix("ssh://git@github.com/"))
        .map(|s| s.trim_end_matches('/').trim_end_matches(".git").to_string());
    match repo {
        Some(r) if r.contains('/') => Ok(r),
        _ => anyhow::bail!("could not parse owner/repo from origin ({url})"),
    }
}

// ---------- docs ----------

async fn docs(kind_arg: Option<templates::DocKind>) -> Result<()> {
    let client = Client::anonymous()?;
    let kind = match kind_arg {
        Some(k) => k,
        None => {
            let labels: Vec<&str> = templates::DocKind::ALL.iter().map(|k| k.label()).collect();
            let i = Select::new()
                .with_prompt("Generate")
                .items(&labels)
                .default(0)
                .interact()?;
            templates::DocKind::ALL[i]
        }
    };
    let items = templates::list(&client, kind).await?;
    let names: Vec<String> = items.iter().map(|t| t.name.clone()).collect();
    let i = Select::new()
        .with_prompt(kind.label())
        .items(&names)
        .default(0)
        .interact()?;
    let body = templates::content(&client, kind, &items[i]).await?;
    let path = PathBuf::from(kind.target());
    if path.exists()
        && !Confirm::new()
            .with_prompt(format!("{} exists — overwrite?", path.display()))
            .default(false)
            .interact()?
    {
        println!("aborted");
        return Ok(());
    }
    std::fs::write(&path, body).with_context(|| format!("write {}", path.display()))?;
    println!("wrote {} ({})", path.display(), items[i].name);
    Ok(())
}

// ---------- dashboard TUI ----------

enum Tab {
    Repos,
    Pulls,
}

enum Msg {
    Repos(Result<Vec<Repo>, String>),
    Pulls(Result<pulls::PullPage, String>),
    Merged(Result<String, String>),
}

struct App {
    tab: Tab,
    repos: Vec<Repo>,
    pulls: Vec<Pull>,
    pull_pages: Vec<Option<String>>, // cursors used per page; index = page
    page: usize,
    has_next: bool,
    cursor: usize,
    loading: bool,
    status: String,
    confirm: Option<(String, u64)>, // repo, number pending merge
}

async fn dashboard() -> Result<()> {
    let client = authed_client()?;
    let mut app = App {
        tab: Tab::Repos,
        repos: Vec::new(),
        pulls: Vec::new(),
        pull_pages: vec![None],
        page: 0,
        has_next: false,
        cursor: 0,
        loading: true,
        status: String::new(),
        confirm: None,
    };
    let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel::<Msg>();
    let c1 = client.clone();
    let t1 = tx.clone();
    tokio::spawn(async move {
        let r = repos::list_repos(&c1).await;
        let _ = t1.send(Msg::Repos(r.map_err(|e| e.to_string())));
    });
    let c2 = client.clone();
    let t2 = tx.clone();
    tokio::spawn(async move {
        let r = pulls::search_pulls(&c2, None).await;
        let _ = t2.send(Msg::Pulls(r.map_err(|e| e.to_string())));
    });

    let mut terminal = Terminal::new(CrosstermBackend::new(std::io::stdout()))?;
    terminal.clear()?;
    loop {
        terminal.draw(|f| draw(f, &app))?;
        if event::poll(std::time::Duration::from_millis(80))?
            && let Event::Key(k) = event::read()?
            && k.kind == KeyEventKind::Press
        {
            handle_key(&mut app, k.code, &client, &tx);
            if matches!(k.code, KeyCode::Char('q') | KeyCode::Esc) && app.confirm.is_none() {
                break;
            }
        }
        while let Ok(msg) = rx.try_recv() {
            match msg {
                Msg::Repos(Ok(r)) => {
                    app.repos = r;
                    app.loading = false;
                }
                Msg::Repos(Err(e)) => {
                    app.status = format!("repos: {e}");
                    app.loading = false;
                }
                Msg::Pulls(Ok(p)) => {
                    app.pulls = p.pulls;
                    app.has_next = p.has_next;
                    if let Some(c) = p.end_cursor {
                        if app.pull_pages.len() <= app.page + 1 {
                            app.pull_pages.push(Some(c));
                        } else {
                            app.pull_pages[app.page + 1] = Some(c);
                        }
                    }
                    app.loading = false;
                }
                Msg::Pulls(Err(e)) => {
                    app.status = format!("pulls: {e}");
                    app.loading = false;
                }
                Msg::Merged(Ok(m)) => app.status = m,
                Msg::Merged(Err(e)) => app.status = format!("merge failed: {e}"),
            }
        }
    }
    terminal.clear()?;
    Ok(())
}

fn handle_key(
    app: &mut App,
    code: KeyCode,
    client: &Client,
    tx: &tokio::sync::mpsc::UnboundedSender<Msg>,
) {
    // Merge confirmation takes precedence.
    if let Some((repo, num)) = app.confirm.clone() {
        match code {
            KeyCode::Char('y') | KeyCode::Enter => {
                app.confirm = None;
                app.status = format!("merging {repo}#{num}…");
                let c = client.clone();
                let t = tx.clone();
                tokio::spawn(async move {
                    let r = pulls::merge_pull(&c, &repo, num)
                        .await
                        .map(|_| format!("merged {repo}#{num}"))
                        .map_err(|e| e.to_string());
                    let _ = t.send(Msg::Merged(r));
                });
            }
            KeyCode::Char('n') | KeyCode::Esc => app.confirm = None,
            _ => {}
        }
        return;
    }

    match code {
        KeyCode::Tab | KeyCode::Right => {
            app.tab = match app.tab {
                Tab::Repos => Tab::Pulls,
                Tab::Pulls => Tab::Repos,
            };
            app.cursor = 0;
        }
        KeyCode::Char('q') | KeyCode::Esc => {} // handled by caller
        KeyCode::Char('r') => {
            app.loading = true;
            let c = client.clone();
            let t = tx.clone();
            match app.tab {
                Tab::Repos => {
                    tokio::spawn(async move {
                        let _ = t.send(Msg::Repos(
                            repos::list_repos(&c).await.map_err(|e| e.to_string()),
                        ));
                    });
                }
                Tab::Pulls => {
                    let cursor = app.pull_pages[app.page].clone();
                    let c = client.clone();
                    let t = tx.clone();
                    tokio::spawn(async move {
                        let _ = t.send(Msg::Pulls(
                            pulls::search_pulls(&c, cursor.as_deref())
                                .await
                                .map_err(|e| e.to_string()),
                        ));
                    });
                }
            }
        }
        KeyCode::Down | KeyCode::Char('j') => {
            app.cursor = app.cursor.saturating_add(1);
            clamp_cursor(app);
        }
        KeyCode::Up | KeyCode::Char('k') => {
            app.cursor = app.cursor.saturating_sub(1);
            clamp_cursor(app);
        }
        KeyCode::Char('m') if matches!(app.tab, Tab::Pulls) => {
            if let Some(p) = app.pulls.get(app.cursor) {
                if p.mergeable == "MERGEABLE" && !p.is_draft {
                    app.confirm = Some((p.repository.name_with_owner.clone(), p.number));
                } else {
                    app.status = format!(
                        "{}#{} not mergeable ({})",
                        p.repository.name_with_owner, p.number, p.mergeable
                    );
                }
            }
        }
        KeyCode::Char('n') if matches!(app.tab, Tab::Pulls) && app.has_next => {
            if let Some(Some(c)) = app.pull_pages.get(app.page + 1) {
                app.page += 1;
                app.cursor = 0;
                let c = c.clone();
                let cl = client.clone();
                let t = tx.clone();
                app.loading = true;
                tokio::spawn(async move {
                    let _ = t.send(Msg::Pulls(
                        pulls::search_pulls(&cl, Some(&c))
                            .await
                            .map_err(|e| e.to_string()),
                    ));
                });
            }
        }
        KeyCode::Char('p') if matches!(app.tab, Tab::Pulls) && app.page > 0 => {
            app.page -= 1;
            app.cursor = 0;
            let c = app.pull_pages[app.page].clone();
            let cl = client.clone();
            let t = tx.clone();
            app.loading = true;
            tokio::spawn(async move {
                let _ = t.send(Msg::Pulls(
                    pulls::search_pulls(&cl, c.as_deref())
                        .await
                        .map_err(|e| e.to_string()),
                ));
            });
        }
        _ => {}
    }
}

fn clamp_cursor(app: &mut App) {
    let len = match app.tab {
        Tab::Repos => app.repos.len(),
        Tab::Pulls => app.pulls.len(),
    };
    if len == 0 {
        app.cursor = 0;
    } else if app.cursor >= len {
        app.cursor = len - 1;
    }
}

fn draw(f: &mut ratatui::Frame, app: &App) {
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
