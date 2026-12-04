use anyhow::Result;
use serde_json::{Value, json};

use crate::client::Client;
use crate::models::Repo;

const REPOS_QUERY: &str = r#"
query {
  viewer {
    repositories(first: 100, orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        nameWithOwner
        url
        stargazerCount
        forkCount
        issues(states: OPEN) { totalCount }
        pullRequests(states: OPEN) { totalCount }
        defaultBranchRef {
          target {
            ... on Commit {
              statusCheckRollup { state }
            }
          }
        }
      }
    }
  }
}"#;

/// Fetch viewer repos, sorted by stars desc then name asc (same as the web dashboard).
pub async fn list_repos(client: &Client) -> Result<Vec<Repo>> {
    let data = client.graphql(REPOS_QUERY, json!({})).await?;
    let nodes = data["viewer"]["repositories"]["nodes"]
        .as_array()
        .cloned()
        .unwrap_or_default();
    let mut repos: Vec<Repo> = serde_json::from_value(Value::Array(nodes)).unwrap_or_default();
    repos.sort_by(|a, b| {
        b.stars
            .cmp(&a.stars)
            .then_with(|| a.name_with_owner.cmp(&b.name_with_owner))
    });
    Ok(repos)
}
