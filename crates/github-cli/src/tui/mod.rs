mod input;
mod render;

use anyhow::Result;
use crossterm::event::{self, Event, KeyCode, KeyEventKind};
use github_core::models::{Pull, Repo};
use github_core::{pulls, repos};
use ratatui::Terminal;
use ratatui::backend::CrosstermBackend;

use crate::util::authed_client;
use input::handle_key;
use render::draw;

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

pub(crate) async fn dashboard() -> Result<()> {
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
