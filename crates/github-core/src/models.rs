use serde::Deserialize;

#[derive(Debug, Clone, Deserialize)]
pub struct Repo {
    #[serde(rename = "nameWithOwner")]
    pub name_with_owner: String,
    pub url: String,
    #[serde(rename = "stargazerCount", default)]
    pub stars: u64,
    #[serde(rename = "forkCount", default)]
    pub forks: u64,
    #[serde(rename = "issues", default)]
    pub issues: Count,
    #[serde(rename = "pullRequests", default)]
    pub pull_requests: Count,
    #[serde(rename = "defaultBranchRef")]
    pub default_branch_ref: Option<BranchRef>,
}

#[derive(Debug, Clone, Default, Deserialize)]
pub struct Count {
    #[serde(rename = "totalCount", default)]
    pub total: u64,
}

#[derive(Debug, Clone, Deserialize)]
pub struct BranchRef {
    pub target: Target,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Target {
    #[serde(rename = "statusCheckRollup")]
    pub status_check_rollup: Option<Rollup>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Rollup {
    pub state: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Pull {
    pub number: u64,
    pub title: String,
    pub url: String,
    #[serde(rename = "isDraft", default)]
    pub is_draft: bool,
    pub mergeable: String,
    #[serde(rename = "headRefName")]
    pub head_ref: String,
    #[serde(rename = "baseRefName")]
    pub base_ref: String,
    pub author: Option<Author>,
    pub repository: Repository,
    pub commits: Commits,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Author {
    pub login: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Repository {
    #[serde(rename = "nameWithOwner")]
    pub name_with_owner: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Commits {
    pub nodes: Vec<CommitNode>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CommitNode {
    #[serde(rename = "commit")]
    pub commit: Commit,
}

#[derive(Debug, Clone, Deserialize)]
pub struct Commit {
    #[serde(rename = "statusCheckRollup")]
    pub status_check_rollup: Option<Rollup>,
}

impl Pull {
    pub fn ci_state(&self) -> Option<&str> {
        self.commits
            .nodes
            .first()
            .and_then(|n| n.commit.status_check_rollup.as_ref())
            .map(|r| r.state.as_str())
    }
}
