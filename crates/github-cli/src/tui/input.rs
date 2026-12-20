use crossterm::event::KeyCode;
use github_core::client::Client;
use github_core::{pulls, repos};

use super::{App, Msg, Tab};

pub(super) fn handle_key(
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
