use std::path::PathBuf;

use anyhow::{Context, Result};
use github_core::client::Client;
use github_core::{langs, pulls, repos as repos_api, token};

use crate::util::{authed_client, ci_label, detect_repo, print_pulls, repo_ci};

pub(crate) async fn repos() -> Result<()> {
    let client = authed_client()?;
    for r in repos_api::list_repos(&client).await? {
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

pub(crate) async fn pulls() -> Result<()> {
    let client = authed_client()?;
    let page = pulls::search_pulls(&client, None).await?;
    print_pulls(&page.pulls);
    Ok(())
}

pub(crate) async fn merge(repo: String, number: u64) -> Result<()> {
    let client = authed_client()?;
    pulls::merge_pull(&client, &repo, number).await?;
    println!("merged {repo}#{number}");
    Ok(())
}

pub(crate) async fn languages(repo: Option<String>, out: Option<PathBuf>) -> Result<()> {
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

pub(crate) fn cron(expression: &str, count: usize) -> Result<()> {
    let schedule = github_cron::Schedule::parse(expression)
        .map_err(|error| anyhow::anyhow!("invalid cron expression: {error}"))?;
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs() as i64)
        .unwrap_or(0);
    println!("{expression}");
    println!("{}", schedule.describe());
    println!();
    println!("next {count} occurrence(s), UTC (GitHub Actions evaluates schedules in UTC):");
    for unix in schedule.next_after(now, count) {
        println!("  {}", github_cron::format_unix_utc(unix));
    }
    if schedule.next_after(now, count).is_empty() {
        println!(
            "  (none within the next 9 years — the expression may be impossible, e.g. Feb 31)"
        );
    }
    Ok(())
}
