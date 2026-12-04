use anyhow::{Context, Result, bail};
use serde_json::{Value, json};

use crate::client::Client;
use crate::models::Pull;

const PULLS_QUERY: &str = r#"
query($q: String!, $after: String) {
  search(query: $q, type: ISSUE, first: 50, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on PullRequest {
        number
        title
        url
        isDraft
        mergeable
        headRefName
        baseRefName
        author { login }
        repository { nameWithOwner }
        commits(last: 1) {
          nodes {
            commit {
              statusCheckRollup { state }
            }
          }
        }
      }
    }
  }
}"#;

pub struct PullPage {
    pub pulls: Vec<Pull>,
    pub has_next: bool,
    pub end_cursor: Option<String>,
}

/// Open PRs across all of the viewer's repos (`is:pr is:open user:@me`).
pub async fn search_pulls(client: &Client, after: Option<&str>) -> Result<PullPage> {
    let data = client
        .graphql(
            PULLS_QUERY,
            json!({ "q": "is:pr is:open user:@me", "after": after }),
        )
        .await?;
    let search = &data["search"];
    let nodes = search["nodes"].as_array().cloned().unwrap_or_default();
    let pulls: Vec<Pull> =
        serde_json::from_value(Value::Array(nodes)).context("failed to parse pull nodes")?;
    Ok(PullPage {
        pulls,
        has_next: search["pageInfo"]["hasNextPage"].as_bool().unwrap_or(false),
        end_cursor: search["pageInfo"]["endCursor"].as_str().map(str::to_string),
    })
}

/// Squash-merge a PR. `repo` is `owner/name`.
pub async fn merge_pull(client: &Client, repo: &str, number: u64) -> Result<()> {
    let path = format!("/repos/{repo}/pulls/{number}/merge");
    let v = client
        .rest("PUT", &path, Some(json!({ "merge_method": "squash" })))
        .await?;
    if v["merged"].as_bool() == Some(true) {
        Ok(())
    } else {
        let msg = v["message"].as_str().unwrap_or("merge failed");
        bail!("merge failed: {msg}");
    }
}

/// Language byte counts for a repo (`owner/name` or `owner/name#n` not supported).
pub async fn repo_languages(client: &Client, repo: &str) -> Result<Vec<(String, u64)>> {
    let path = format!("/repos/{repo}/languages");
    let v = client.rest("GET", &path, None).await?;
    let obj = v.as_object().context("unexpected languages response")?;
    let mut out: Vec<(String, u64)> = obj
        .iter()
        .filter_map(|(k, v)| v.as_u64().map(|b| (k.clone(), b)))
        .collect();
    out.sort_by_key(|x| std::cmp::Reverse(x.1));
    Ok(out)
}
