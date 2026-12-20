use anyhow::{Context, Result};
use github_core::client::Client;
use github_core::models::{Pull, Repo};
use github_core::token;

pub(crate) fn authed_client() -> Result<Client> {
    Client::new(token::resolve_token()?)
}

pub(crate) fn repo_ci(r: &Repo) -> Option<&str> {
    r.default_branch_ref
        .as_ref()
        .and_then(|b| b.target.status_check_rollup.as_ref())
        .map(|s| s.state.as_str())
}

pub(crate) fn ci_label(state: Option<&str>) -> &'static str {
    match state {
        Some("SUCCESS") => "green",
        Some("FAILURE") | Some("ERROR") => "red",
        Some("PENDING") | Some("EXPECTED") => "pending",
        _ => "—",
    }
}

pub(crate) fn print_pulls(list: &[Pull]) {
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

pub(crate) fn truncate(s: &str, n: usize) -> String {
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
pub(crate) fn detect_repo() -> Result<String> {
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
