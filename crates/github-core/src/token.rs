use anyhow::{Context, Result, bail};

/// Resolve a GitHub token: env var, then `gh auth token`.
pub fn resolve_token() -> Result<String> {
    if let Ok(t) = std::env::var("GITHUB_TOKEN")
        && !t.trim().is_empty()
    {
        return Ok(t.trim().to_string());
    }
    if let Ok(t) = std::env::var("GH_TOKEN")
        && !t.trim().is_empty()
    {
        return Ok(t.trim().to_string());
    }
    let out = std::process::Command::new("gh")
        .args(["auth", "token"])
        .output()
        .context("no token: set GITHUB_TOKEN or install/authenticate gh")?;
    if !out.status.success() {
        bail!("no token: set GITHUB_TOKEN or run `gh auth login`");
    }
    let t = String::from_utf8_lossy(&out.stdout).trim().to_string();
    if t.is_empty() {
        bail!("no token: `gh auth token` returned empty output");
    }
    Ok(t)
}
