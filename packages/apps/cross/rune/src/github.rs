use std::io::Read;
use std::time::Duration;

use serde_json::{Value, json};

/// REST/GraphQL root. `GITHUB_API_BASE` overrides it (e.g. a local mock
/// server for e2e); defaults to api.github.com.
fn api_base() -> String {
    std::env::var("GITHUB_API_BASE")
        .ok()
        .map(|base| base.trim_end_matches('/').to_string())
        .filter(|base| !base.is_empty())
        .unwrap_or_else(|| "https://api.github.com".into())
}

pub const REPOS_QUERY: &str = r#"query {
  viewer {
    repositories(first: 100, orderBy: { field: PUSHED_AT, direction: DESC }) {
      nodes {
        nameWithOwner
        url
        homepageUrl
        isPrivate
        stargazerCount
        forkCount
        issues(states: OPEN) { totalCount }
        pullRequests(states: OPEN) { totalCount }
        defaultBranchRef {
          target { ... on Commit { statusCheckRollup { state } } }
        }
      }
    }
  }
}"#;

pub const PULLS_QUERY: &str = r#"query($q: String!, $after: String) {
  viewer { login }
  search(query: $q, type: ISSUE, first: 50, after: $after) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on PullRequest {
        number
        title
        url
        isDraft
        mergeable
        reviewDecision
        updatedAt
        author { login }
        repository { nameWithOwner }
        headRefName
        baseRefName
        commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
      }
    }
  }
}"#;

pub const ISSUES_QUERY: &str = r#"query($q: String!, $after: String) {
  viewer { login }
  search(query: $q, type: ISSUE, first: 50, after: $after) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on Issue {
        number
        title
        url
        state
        updatedAt
        author { login }
        repository { nameWithOwner }
        comments { totalCount }
        labels(first: 6) { nodes { name color } }
      }
    }
  }
}"#;

pub const WRAPPED_QUERY: &str = r#"query {
  viewer {
    login
    name
    avatarUrl
    followers { totalCount }
    following { totalCount }
    gists(first: 1) { totalCount }
    repositories(first: 1, ownerAffiliations: OWNER) { totalCount }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays { contributionCount date }
        }
      }
      contributionYears
      hasAnyRestrictedContributions
      restrictedContributionsCount
      totalRepositoriesWithContributedCommits
      totalRepositoriesWithContributedPullRequests
      totalRepositoriesWithContributedIssues
      totalRepositoriesWithContributedPullRequestReviews
      totalRepositoryContributions
      repositoryContributions(first: 10, orderBy: { direction: DESC }) {
        nodes { occurredAt repository { nameWithOwner } }
      }
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalPullRequestReviewContributions
      commitContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount }
        contributions { totalCount }
      }
      pullRequestContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount }
        contributions { totalCount }
      }
      issueContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount }
        contributions { totalCount }
      }
      pullRequestReviewContributionsByRepository(maxRepositories: 25) {
        repository { nameWithOwner stargazerCount }
        contributions { totalCount }
      }
    }
    pullRequests(first: 100, states: [MERGED]) { totalCount }
    issues(states: [CLOSED]) { totalCount }
    recentRepos: repositories(
      first: 60
      orderBy: { field: PUSHED_AT, direction: DESC }
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER]
    ) {
      nodes {
        languages(first: 10) { edges { size node { name } } }
      }
    }
  }
}"#;

#[derive(Clone)]
pub struct Client {
    token: String,
}

impl Client {
    pub fn new(token: impl Into<String>) -> Self {
        Self {
            token: token.into(),
        }
    }

    fn agent() -> ureq::Agent {
        ureq::Agent::config_builder()
            .timeout_global(Some(Duration::from_secs(15)))
            .http_status_as_error(false)
            .build()
            .new_agent()
    }

    fn read_body(mut response: ureq::http::Response<ureq::Body>) -> Result<Vec<u8>, String> {
        let mut out = Vec::new();
        response
            .body_mut()
            .as_reader()
            .read_to_end(&mut out)
            .map_err(|error| error.to_string())?;
        Ok(out)
    }

    fn truncate(text: &str) -> String {
        text.chars().take(300).collect()
    }

    pub fn graphql(&self, query: &str, variables: Value) -> Result<Value, String> {
        let body = json!({ "query": query, "variables": variables }).to_string();
        let auth = format!("Bearer {}", self.token);
        let response = Self::agent()
            .post(&format!("{}/graphql", api_base()))
            .header("Authorization", &auth)
            .header("Accept", "application/vnd.github+json")
            .header("X-GitHub-Api-Version", "2022-11-28")
            .header("Content-Type", "application/json")
            .header("User-Agent", "github-companion-rune")
            .send(body.as_bytes())
            .map_err(|error| error.to_string())?;
        let status = response.status().as_u16();
        let bytes = Self::read_body(response)?;
        let text = String::from_utf8_lossy(&bytes);
        if !(200..300).contains(&status) {
            return Err(format!("graphql HTTP {status}: {}", Self::truncate(&text)));
        }
        let value: Value = serde_json::from_slice(&bytes).map_err(|error| error.to_string())?;
        if let Some(errors) = value["errors"].as_array()
            && !errors.is_empty()
        {
            return Err(format!(
                "graphql error: {}",
                errors[0]["message"].as_str().unwrap_or("unknown")
            ));
        }
        Ok(value["data"].clone())
    }

    pub fn rest(&self, method: &str, path: &str, body: Option<Value>) -> Result<Value, String> {
        let url = format!("{}{}", api_base(), path);
        let auth = format!("Bearer {}", self.token);
        let agent = Self::agent();
        let body_text = body.map(|body| body.to_string()).unwrap_or_default();
        let response = match method {
            "GET" => agent
                .get(&url)
                .header("Authorization", &auth)
                .header("Accept", "application/vnd.github+json")
                .header("X-GitHub-Api-Version", "2022-11-28")
                .header("User-Agent", "github-companion-rune")
                .call()
                .map_err(|error| error.to_string())?,
            "POST" => agent
                .post(&url)
                .header("Authorization", &auth)
                .header("Accept", "application/vnd.github+json")
                .header("X-GitHub-Api-Version", "2022-11-28")
                .header("Content-Type", "application/json")
                .header("User-Agent", "github-companion-rune")
                .send(body_text.as_bytes())
                .map_err(|error| error.to_string())?,
            "PUT" => agent
                .put(&url)
                .header("Authorization", &auth)
                .header("Accept", "application/vnd.github+json")
                .header("X-GitHub-Api-Version", "2022-11-28")
                .header("Content-Type", "application/json")
                .header("User-Agent", "github-companion-rune")
                .send(body_text.as_bytes())
                .map_err(|error| error.to_string())?,
            "PATCH" => agent
                .patch(&url)
                .header("Authorization", &auth)
                .header("Accept", "application/vnd.github+json")
                .header("X-GitHub-Api-Version", "2022-11-28")
                .header("Content-Type", "application/json")
                .header("User-Agent", "github-companion-rune")
                .send(body_text.as_bytes())
                .map_err(|error| error.to_string())?,
            "DELETE" => agent
                .delete(&url)
                .header("Authorization", &auth)
                .header("Accept", "application/vnd.github+json")
                .header("X-GitHub-Api-Version", "2022-11-28")
                .header("User-Agent", "github-companion-rune")
                .call()
                .map_err(|error| error.to_string())?,
            _ => return Err(format!("unsupported GitHub REST method {method}")),
        };
        let status = response.status().as_u16();
        let bytes = Self::read_body(response)?;
        if status == 204 {
            return Ok(Value::Null);
        }
        let text = String::from_utf8_lossy(&bytes);
        if !(200..300).contains(&status) {
            return Err(format!(
                "REST {status}: {}",
                Self::truncate(if text.trim().is_empty() {
                    "empty response"
                } else {
                    &text
                })
            ));
        }
        if text.trim().is_empty() {
            return Ok(Value::Null);
        }
        serde_json::from_slice(&bytes).map_err(|error| format!("invalid JSON from {path}: {error}"))
    }

    pub fn validate(&self) -> Result<String, String> {
        let value = self.rest("GET", "/user", None)?;
        value["login"]
            .as_str()
            .map(str::to_string)
            .ok_or_else(|| "missing login in /user response".into())
    }
}
