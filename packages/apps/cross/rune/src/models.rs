use serde_json::Value;
use std::collections::HashMap;

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Repository {
    pub name_with_owner: String,
    pub url: String,
    pub homepage_url: Option<String>,
    pub is_private: bool,
    pub stars: u64,
    pub forks: u64,
    pub issues: u64,
    pub pull_requests: u64,
    pub ci_state: Option<String>,
}

impl Repository {
    pub fn matches_search(&self, query: &str) -> bool {
        let query = query.trim().to_lowercase();
        query.is_empty()
            || [
                self.name_with_owner.as_str(),
                self.url.as_str(),
                self.homepage_url.as_deref().unwrap_or_default(),
                if self.is_private { "private" } else { "public" },
            ]
            .iter()
            .any(|part| part.to_lowercase().contains(&query))
    }
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct PullRequest {
    pub number: u64,
    pub title: String,
    pub url: String,
    pub is_draft: bool,
    pub mergeable: String,
    pub review_decision: Option<String>,
    pub updated_at: String,
    pub author: String,
    pub repository: String,
    pub head_ref: String,
    pub base_ref: String,
    pub ci_state: Option<String>,
}

impl PullRequest {
    pub fn key(&self) -> String {
        format!("{}#{}", self.repository, self.number)
    }

    pub fn ci_failed(&self) -> bool {
        matches!(self.ci_state.as_deref(), Some("FAILURE" | "ERROR"))
    }

    pub fn can_merge(&self) -> bool {
        self.mergeable == "MERGEABLE" && !self.is_draft && !self.ci_failed()
    }

    pub fn matches_search(&self, query: &str) -> bool {
        let query = query.trim().to_lowercase();
        let number = self.number.to_string();
        let hash_number = format!("#{}", self.number);
        query.is_empty()
            || [
                self.title.as_str(),
                self.repository.as_str(),
                number.as_str(),
                hash_number.as_str(),
                self.author.as_str(),
                self.head_ref.as_str(),
                self.base_ref.as_str(),
                if self.is_draft { "draft" } else { "" },
            ]
            .iter()
            .any(|part| part.to_lowercase().contains(&query))
    }
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Issue {
    pub number: u64,
    pub title: String,
    pub url: String,
    pub state: String,
    pub updated_at: String,
    pub author: String,
    pub repository: String,
    pub labels: Vec<String>,
    pub comments: u64,
}

impl Issue {
    pub fn key(&self) -> String {
        format!("{}#{}", self.repository, self.number)
    }

    pub fn matches_search(&self, query: &str) -> bool {
        let query = query.trim().to_lowercase();
        let number = self.number.to_string();
        let hash_number = format!("#{}", self.number);
        query.is_empty()
            || [
                self.title.as_str(),
                self.repository.as_str(),
                number.as_str(),
                hash_number.as_str(),
                self.author.as_str(),
            ]
            .iter()
            .any(|part| part.to_lowercase().contains(&query))
            || self
                .labels
                .iter()
                .any(|label| label.to_lowercase().contains(&query))
    }
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct ActionRun {
    pub id: u64,
    pub repo: String,
    pub name: String,
    pub title: String,
    pub status: String,
    pub url: String,
    pub created_at: String,
    pub branch: String,
    pub event: String,
    pub attempt: u64,
    pub runners: Vec<(String, u64)>,
}

impl ActionRun {
    pub fn is_active_status(status: &str) -> bool {
        matches!(
            status,
            "queued" | "in_progress" | "waiting" | "requested" | "pending"
        )
    }

    pub fn macos_jobs(&self) -> u64 {
        self.runners
            .iter()
            .filter(|(label, _)| label.starts_with("macos"))
            .map(|(_, count)| *count)
            .sum()
    }

    pub fn matches_search(&self, query: &str) -> bool {
        let query = query.trim().to_lowercase();
        query.is_empty()
            || [
                self.repo.as_str(),
                self.name.as_str(),
                self.title.as_str(),
                self.branch.as_str(),
                self.event.as_str(),
                self.status.as_str(),
                if self.status == "in_progress" {
                    "running"
                } else {
                    ""
                },
            ]
            .iter()
            .any(|part| part.to_lowercase().contains(&query))
            || self
                .runners
                .iter()
                .any(|(label, _)| label.to_lowercase().contains(&query))
    }
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Artifact {
    pub id: u64,
    pub repo: String,
    pub name: String,
    pub size_in_bytes: u64,
    pub url: String,
    pub run_id: u64,
    pub run_url: String,
    pub expired: bool,
    pub created_at: String,
    pub expires_at: String,
    pub branch: String,
    pub digest: String,
}

impl Artifact {
    pub fn key(&self) -> String {
        format!("{}#{}", self.repo, self.id)
    }

    pub fn matches_search(&self, query: &str) -> bool {
        let query = query.trim().to_lowercase();
        let id = self.id.to_string();
        let hash_id = format!("#{}", self.id);
        let run_id = self.run_id.to_string();
        let size = format_bytes(self.size_in_bytes);
        query.is_empty()
            || [
                self.repo.as_str(),
                self.name.as_str(),
                id.as_str(),
                hash_id.as_str(),
                run_id.as_str(),
                self.branch.as_str(),
                if self.expired { "expired" } else { "active" },
                self.digest.as_str(),
                size.as_str(),
            ]
            .iter()
            .any(|part| part.to_lowercase().contains(&query))
    }
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Release {
    pub id: u64,
    pub repo: String,
    pub tag_name: String,
    pub name: String,
    pub url: String,
    pub draft: bool,
    pub prerelease: bool,
    pub created_at: String,
    pub published_at: String,
    pub target_commitish: String,
    pub author: String,
    pub asset_count: u64,
    pub asset_bytes: u64,
    pub download_count: u64,
}

impl Release {
    pub fn key(&self) -> String {
        format!("{}#{}", self.repo, self.id)
    }

    pub fn title(&self) -> &str {
        let name = self.name.trim();
        if name.is_empty() {
            self.tag_name.as_str()
        } else {
            name
        }
    }

    pub fn status(&self) -> &'static str {
        if self.draft {
            "draft"
        } else if self.prerelease {
            "prerelease"
        } else {
            "stable"
        }
    }

    pub fn sort_timestamp(&self) -> &str {
        if self.published_at.is_empty() {
            self.created_at.as_str()
        } else {
            self.published_at.as_str()
        }
    }

    pub fn matches_search(&self, query: &str) -> bool {
        let query = query.trim().to_lowercase();
        let id = self.id.to_string();
        let hash_id = format!("#{}", self.id);
        let asset_bytes = format_bytes(self.asset_bytes);
        let downloads = self.download_count.to_string();
        let asset_count = self.asset_count.to_string();
        query.is_empty()
            || [
                self.repo.as_str(),
                self.title(),
                self.tag_name.as_str(),
                id.as_str(),
                hash_id.as_str(),
                self.target_commitish.as_str(),
                self.author.as_str(),
                self.status(),
                if self.status() == "stable" {
                    "release"
                } else {
                    ""
                },
                asset_count.as_str(),
                asset_bytes.as_str(),
                downloads.as_str(),
            ]
            .iter()
            .any(|part| part.to_lowercase().contains(&query))
    }
}

pub fn format_bytes(bytes: u64) -> String {
    if bytes < 1024 {
        return format!("{bytes} B");
    }
    let units = ["KB", "MB", "GB", "TB"];
    let mut value = bytes as f64;
    let mut unit = "B";
    for next in units {
        if value < 1024.0 {
            break;
        }
        value /= 1024.0;
        unit = next;
    }
    let formatted = if value >= 10.0 {
        format!("{value:.0}")
    } else {
        format!("{value:.1}")
    };
    format!("{} {unit}", formatted.trim_end_matches(".0"))
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct ContributionDay {
    pub date: String,
    pub count: u64,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct WrappedRepo {
    pub name: String,
    pub stars: u64,
    pub commits: u64,
    pub prs: u64,
    pub issues: u64,
    pub reviews: u64,
    pub total: u64,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct LanguageBytes {
    pub name: String,
    pub bytes: u64,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct WrappedStats {
    pub login: String,
    pub name: Option<String>,
    pub followers: u64,
    pub following: u64,
    pub gists: u64,
    pub repo_count: u64,
    pub years_active: u64,
    pub total_contributions: u64,
    pub active_days: u64,
    pub days: Vec<ContributionDay>,
    pub best_day: Option<ContributionDay>,
    pub longest_streak: u64,
    pub current_streak: u64,
    pub commits: u64,
    pub pull_requests: u64,
    pub issues: u64,
    pub reviews: u64,
    pub merged_prs: u64,
    pub closed_issues: u64,
    pub contributed_repo_count: u64,
    pub repos_created: u64,
    pub top_repos: Vec<WrappedRepo>,
    pub languages: Vec<LanguageBytes>,
    pub badges: Vec<String>,
}

fn value_string(value: &Value, key: &str) -> String {
    value[key].as_str().unwrap_or_default().to_string()
}

fn value_u64(value: &Value, key: &str) -> u64 {
    value[key].as_u64().unwrap_or(0)
}

fn total_count(value: &Value) -> u64 {
    value_u64(value, "totalCount")
}

pub fn parse_repositories(data: &Value) -> Vec<Repository> {
    let mut repos: Vec<Repository> = data
        .pointer("/viewer/repositories/nodes")
        .and_then(Value::as_array)
        .map(|nodes| {
            nodes
                .iter()
                .filter(|node| !node.is_null())
                .map(|node| Repository {
                    name_with_owner: value_string(node, "nameWithOwner"),
                    url: value_string(node, "url"),
                    homepage_url: node["homepageUrl"].as_str().map(str::to_string),
                    is_private: node["isPrivate"].as_bool().unwrap_or(false),
                    stars: value_u64(node, "stargazerCount"),
                    forks: value_u64(node, "forkCount"),
                    issues: total_count(&node["issues"]),
                    pull_requests: total_count(&node["pullRequests"]),
                    ci_state: node
                        .pointer("/defaultBranchRef/target/statusCheckRollup/state")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                })
                .collect()
        })
        .unwrap_or_default();
    repos.sort_by(|a, b| {
        b.stars
            .cmp(&a.stars)
            .then_with(|| a.name_with_owner.cmp(&b.name_with_owner))
    });
    repos
}

pub fn parse_pull_requests(data: &Value) -> Vec<PullRequest> {
    data.pointer("/search/nodes")
        .and_then(Value::as_array)
        .map(|nodes| {
            nodes
                .iter()
                .filter(|node| !node.is_null() && node["number"].as_u64().is_some())
                .map(|node| PullRequest {
                    number: value_u64(node, "number"),
                    title: value_string(node, "title"),
                    url: value_string(node, "url"),
                    is_draft: node["isDraft"].as_bool().unwrap_or(false),
                    mergeable: value_string(node, "mergeable"),
                    review_decision: node["reviewDecision"].as_str().map(str::to_string),
                    updated_at: value_string(node, "updatedAt"),
                    author: node["author"]["login"].as_str().unwrap_or("unknown").into(),
                    repository: value_string(&node["repository"], "nameWithOwner"),
                    head_ref: value_string(node, "headRefName"),
                    base_ref: value_string(node, "baseRefName"),
                    ci_state: node
                        .pointer("/commits/nodes/0/commit/statusCheckRollup/state")
                        .and_then(Value::as_str)
                        .map(str::to_string),
                })
                .collect()
        })
        .unwrap_or_default()
}

pub fn parse_issues(data: &Value) -> Vec<Issue> {
    data.pointer("/search/nodes")
        .and_then(Value::as_array)
        .map(|nodes| {
            nodes
                .iter()
                .filter(|node| !node.is_null() && node["number"].as_u64().is_some())
                .map(|node| Issue {
                    number: value_u64(node, "number"),
                    title: value_string(node, "title"),
                    url: value_string(node, "url"),
                    state: value_string(node, "state"),
                    updated_at: value_string(node, "updatedAt"),
                    author: node["author"]["login"].as_str().unwrap_or("unknown").into(),
                    repository: value_string(&node["repository"], "nameWithOwner"),
                    labels: node
                        .pointer("/labels/nodes")
                        .and_then(Value::as_array)
                        .map(|labels| {
                            labels
                                .iter()
                                .filter_map(|label| label["name"].as_str().map(str::to_string))
                                .collect()
                        })
                        .unwrap_or_default(),
                    comments: total_count(&node["comments"]),
                })
                .collect()
        })
        .unwrap_or_default()
}

pub fn parse_artifacts(data: &Value, repo: &str) -> Vec<Artifact> {
    data["artifacts"]
        .as_array()
        .map(|artifacts| {
            artifacts
                .iter()
                .filter(|node| !node.is_null() && node["id"].as_u64().is_some())
                .map(|node| {
                    let run_id = node["workflow_run"]["id"].as_u64().unwrap_or(0);
                    Artifact {
                        id: value_u64(node, "id"),
                        repo: repo.into(),
                        name: value_string(node, "name"),
                        size_in_bytes: value_u64(node, "size_in_bytes"),
                        url: value_string(node, "url"),
                        run_id,
                        run_url: if run_id == 0 {
                            format!("https://github.com/{repo}/actions")
                        } else {
                            format!("https://github.com/{repo}/actions/runs/{run_id}")
                        },
                        expired: node["expired"].as_bool().unwrap_or(false),
                        created_at: value_string(node, "created_at"),
                        expires_at: value_string(node, "expires_at"),
                        branch: node["workflow_run"]["head_branch"]
                            .as_str()
                            .unwrap_or_default()
                            .into(),
                        digest: value_string(node, "digest"),
                    }
                })
                .collect()
        })
        .unwrap_or_default()
}

pub fn parse_releases(data: &Value, repo: &str) -> Vec<Release> {
    data.as_array()
        .map(|releases| {
            releases
                .iter()
                .filter(|node| !node.is_null() && node["id"].as_u64().is_some())
                .map(|node| {
                    let assets = node["assets"].as_array().cloned().unwrap_or_default();
                    Release {
                        id: value_u64(node, "id"),
                        repo: repo.into(),
                        tag_name: value_string(node, "tag_name"),
                        name: value_string(node, "name"),
                        url: value_string(node, "html_url"),
                        draft: node["draft"].as_bool().unwrap_or(false),
                        prerelease: node["prerelease"].as_bool().unwrap_or(false),
                        created_at: value_string(node, "created_at"),
                        published_at: value_string(node, "published_at"),
                        target_commitish: value_string(node, "target_commitish"),
                        author: node["author"]["login"].as_str().unwrap_or("unknown").into(),
                        asset_count: assets.len() as u64,
                        asset_bytes: assets
                            .iter()
                            .map(|asset| asset["size"].as_u64().unwrap_or(0))
                            .sum(),
                        download_count: assets
                            .iter()
                            .map(|asset| asset["download_count"].as_u64().unwrap_or(0))
                            .sum(),
                    }
                })
                .collect()
        })
        .unwrap_or_default()
}

fn days_from_civil(mut year: i64, month: i64, day: i64) -> i64 {
    year -= i64::from(month <= 2);
    let era = if year >= 0 { year } else { year - 399 } / 400;
    let year_of_era = year - era * 400;
    let month_prime = month + if month > 2 { -3 } else { 9 };
    let day_of_year = (153 * month_prime + 2) / 5 + day - 1;
    let day_of_era = year_of_era * 365 + year_of_era / 4 - year_of_era / 100 + day_of_year;
    era * 146_097 + day_of_era - 719_468
}

pub fn epoch_day(date: &str) -> Option<i64> {
    let mut parts = date.split('-');
    let year = parts.next()?.parse().ok()?;
    let month = parts.next()?.parse().ok()?;
    let day = parts.next()?.parse().ok()?;
    Some(days_from_civil(year, month, day))
}

pub fn iso_epoch_seconds(value: &str) -> Option<u64> {
    let day = epoch_day(value.get(..10)?)?;
    let hour: u64 = value.get(11..13)?.parse().ok()?;
    let minute: u64 = value.get(14..16)?.parse().ok()?;
    let second: u64 = value.get(17..19)?.parse().ok()?;
    Some((day * 86_400 + (hour * 3_600 + minute * 60 + second) as i64) as u64)
}

pub fn time_ago(iso: &str, now_epoch_seconds: u64) -> String {
    let Some(then) = iso_epoch_seconds(iso) else {
        return iso.to_string();
    };
    let seconds = now_epoch_seconds.saturating_sub(then);
    if seconds < 60 {
        format!("{seconds}s ago")
    } else if seconds < 3_600 {
        format!("{}m ago", seconds / 60)
    } else if seconds < 86_400 {
        format!("{}h ago", seconds / 3_600)
    } else {
        format!("{}d ago", seconds / 86_400)
    }
}

pub fn time_ago_now(iso: &str) -> String {
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |duration| duration.as_secs());
    time_ago(iso, now)
}

pub fn time_until(iso: &str, now_epoch_seconds: u64) -> String {
    let Some(then) = iso_epoch_seconds(iso) else {
        return iso.to_string();
    };
    if then <= now_epoch_seconds {
        return "expired".into();
    }
    let seconds = then - now_epoch_seconds;
    if seconds < 3_600 {
        format!("expires in {}m", (seconds / 60).max(1))
    } else if seconds < 86_400 {
        format!("expires in {}h", seconds / 3_600)
    } else {
        format!("expires in {}d", seconds / 86_400)
    }
}

pub fn time_until_now(iso: &str) -> String {
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |duration| duration.as_secs());
    time_until(iso, now)
}

pub fn streaks(days: &[ContributionDay]) -> (u64, u64) {
    let mut longest = 0;
    let mut run = 0;
    let mut previous = None;
    for day in days {
        let consecutive = previous
            .and_then(|prev: &str| epoch_day(prev).zip(epoch_day(&day.date)))
            .is_some_and(|(prev, current)| current - prev == 1);
        run = if day.count > 0 && previous.is_some() && consecutive {
            run + 1
        } else if day.count > 0 {
            1
        } else {
            0
        };
        longest = longest.max(run);
        previous = Some(day.date.as_str());
    }
    let mut current = 0;
    for day in days.iter().rev() {
        if day.count == 0 {
            break;
        }
        current += 1;
    }
    (longest, current)
}

fn repo_contribution_map(collection: &Value) -> HashMap<String, WrappedRepo> {
    let mut repos = HashMap::<String, WrappedRepo>::new();
    for (list_key, field) in [
        ("commitContributionsByRepository", "commits"),
        ("pullRequestContributionsByRepository", "prs"),
        ("issueContributionsByRepository", "issues"),
        ("pullRequestReviewContributionsByRepository", "reviews"),
    ] {
        if let Some(nodes) = collection[list_key].as_array() {
            for node in nodes.iter().filter(|node| !node.is_null()) {
                let name = node["repository"]["nameWithOwner"]
                    .as_str()
                    .unwrap_or_default()
                    .to_string();
                if name.is_empty() {
                    continue;
                }
                let count = total_count(&node["contributions"]);
                let entry = repos.entry(name.clone()).or_insert_with(|| WrappedRepo {
                    name,
                    stars: value_u64(&node["repository"], "stargazerCount"),
                    ..WrappedRepo::default()
                });
                match field {
                    "commits" => entry.commits += count,
                    "prs" => entry.prs += count,
                    "issues" => entry.issues += count,
                    "reviews" => entry.reviews += count,
                    _ => {}
                }
                entry.total += count;
            }
        }
    }
    repos
}

fn parse_days(collection: &Value) -> Vec<ContributionDay> {
    let mut days: Vec<ContributionDay> = collection
        .pointer("/contributionCalendar/weeks")
        .and_then(Value::as_array)
        .map(|weeks| {
            weeks
                .iter()
                .flat_map(|week| {
                    week["contributionDays"]
                        .as_array()
                        .cloned()
                        .unwrap_or_default()
                })
                .map(|day| ContributionDay {
                    date: value_string(&day, "date"),
                    count: value_u64(&day, "contributionCount"),
                })
                .collect()
        })
        .unwrap_or_default();
    days.retain(|day| !day.date.is_empty());
    days.sort_by(|a, b| a.date.cmp(&b.date));
    days
}

fn parse_languages(viewer: &Value) -> Vec<LanguageBytes> {
    let mut totals = HashMap::<String, u64>::new();
    if let Some(repos) = viewer
        .pointer("/recentRepos/nodes")
        .and_then(Value::as_array)
    {
        for repo in repos.iter().filter(|repo| !repo.is_null()) {
            if let Some(edges) = repo.pointer("/languages/edges").and_then(Value::as_array) {
                for edge in edges {
                    if let Some(name) = edge["node"]["name"].as_str() {
                        *totals.entry(name.into()).or_default() += value_u64(edge, "size");
                    }
                }
            }
        }
    }
    let mut languages: Vec<LanguageBytes> = totals
        .into_iter()
        .map(|(name, bytes)| LanguageBytes { name, bytes })
        .collect();
    languages.sort_by_key(|language| std::cmp::Reverse(language.bytes));
    languages.truncate(8);
    languages
}

fn compute_badges(stats: &WrappedStats) -> Vec<String> {
    let mut badges = Vec::new();
    if stats.total_contributions >= 2000 {
        badges.push("Unstoppable");
    } else if stats.total_contributions >= 1000 {
        badges.push("Power Contributor");
    } else if stats.total_contributions >= 365 {
        badges.push("Daily Driver");
    } else if stats.total_contributions >= 52 {
        badges.push("Weekly Regular");
    }
    if stats.longest_streak >= 30 {
        badges.push("Streak Keeper");
    }
    let total_bytes: u64 = stats.languages.iter().map(|language| language.bytes).sum();
    if total_bytes > 0
        && stats
            .languages
            .first()
            .is_some_and(|language| language.bytes * 10 < total_bytes * 4)
    {
        badges.push("Polyglot");
    }
    if stats.pull_requests >= 50 {
        badges.push("PR Machine");
    }
    if stats.reviews >= 25 {
        badges.push("Reviewer");
    }
    badges.truncate(4);
    badges.into_iter().map(str::to_string).collect()
}

pub fn compute_wrapped(data: &Value) -> Result<WrappedStats, String> {
    let viewer = data
        .get("viewer")
        .ok_or_else(|| "missing viewer in GitHub response".to_string())?;
    let collection = viewer
        .get("contributionsCollection")
        .ok_or_else(|| "missing contributions collection".to_string())?;
    let days = parse_days(collection);
    let best_day = days
        .iter()
        .max_by_key(|day| day.count)
        .filter(|day| day.count > 0)
        .cloned();
    let (longest_streak, current_streak) = streaks(&days);
    let mut top_repos: Vec<WrappedRepo> = repo_contribution_map(collection).into_values().collect();
    top_repos.sort_by_key(|repo| std::cmp::Reverse(repo.total));
    let contributed_repo_count = top_repos.len() as u64;
    top_repos.truncate(8);

    let mut stats = WrappedStats {
        login: value_string(viewer, "login"),
        name: viewer["name"].as_str().map(str::to_string),
        followers: total_count(&viewer["followers"]),
        following: total_count(&viewer["following"]),
        gists: total_count(&viewer["gists"]),
        repo_count: total_count(&viewer["repositories"]),
        years_active: collection["contributionYears"]
            .as_array()
            .map_or(0, Vec::len) as u64,
        total_contributions: collection
            .pointer("/contributionCalendar/totalContributions")
            .and_then(Value::as_u64)
            .unwrap_or_else(|| days.iter().map(|day| day.count).sum()),
        active_days: days.iter().filter(|day| day.count > 0).count() as u64,
        days,
        best_day,
        longest_streak,
        current_streak,
        commits: value_u64(collection, "totalCommitContributions"),
        pull_requests: value_u64(collection, "totalPullRequestContributions"),
        issues: value_u64(collection, "totalIssueContributions"),
        reviews: value_u64(collection, "totalPullRequestReviewContributions"),
        merged_prs: total_count(&viewer["pullRequests"]),
        closed_issues: total_count(&viewer["issues"]),
        contributed_repo_count,
        repos_created: value_u64(collection, "totalRepositoryContributions"),
        top_repos,
        languages: parse_languages(viewer),
        badges: Vec::new(),
    };
    stats.badges = compute_badges(&stats);
    Ok(stats)
}

pub fn format_compact(value: u64) -> String {
    if value >= 1_000_000 {
        format!("{:.1}m", value as f64 / 1_000_000.0)
    } else if value >= 1_000 {
        format!("{:.1}k", value as f64 / 1_000.0)
    } else {
        value.to_string()
    }
}
