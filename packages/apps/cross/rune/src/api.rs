use std::thread;

use serde_json::json;

use crate::github::{Client, ISSUES_QUERY, PULLS_QUERY, REPOS_QUERY, WRAPPED_QUERY};
use crate::models::{
    ActionRun, Artifact, Release, compute_wrapped, parse_artifacts, parse_issues,
    parse_pull_requests, parse_releases, parse_repositories,
};
use crate::state::{MergeResult, Screen, State};

pub fn connect(state: &mut State) {
    let token = state.token_text();
    if token.is_empty() {
        state.connect_error = "Enter a GitHub personal access token".into();
        return;
    }
    state.session_id = state.session_id.wrapping_add(1);
    let session = state.session_id;
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.validating = true;
    state.connect_error.clear();
    state.notice.clear();
    let _ = rune::task::spawn("github token validation", move || {
        let result = Client::new(token.clone()).validate();
        handle.update_if(move |state, _| {
            if state.session_id != session {
                return false;
            }
            state.validating = false;
            match result {
                Ok(login) => {
                    state.token = token;
                    state.viewer_login = login;
                    state.screen = Screen::Main;
                    state.notice = "Connected to GitHub".into();
                    load_all(state);
                }
                Err(error) => {
                    state.connect_error = error;
                }
            }
            true
        });
    });
}

pub fn load_all(state: &mut State) {
    fetch_repositories(state);
    fetch_pull_requests(state);
    fetch_issues(state);
    fetch_actions(state);
    fetch_artifacts(state);
    fetch_releases(state);
    fetch_wrapped(state);
}

pub fn fetch_repositories(state: &mut State) {
    if state.token.is_empty() {
        return;
    }
    state.repos_request = state.repos_request.wrapping_add(1);
    let request = state.repos_request;
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.repos_loading = true;
    state.repos_error.clear();
    let _ = rune::task::spawn("github repositories", move || {
        let result = Client::new(token)
            .graphql(REPOS_QUERY, json!({}))
            .map(|data| parse_repositories(&data));
        handle.update_if(move |state, _| {
            if state.session_id != session || state.repos_request != request {
                return false;
            }
            state.repos_loading = false;
            match result {
                Ok(repos) => state.repos = Some(repos),
                Err(error) => state.repos_error = error,
            }
            true
        });
    });
}

pub fn fetch_pull_requests(state: &mut State) {
    if state.token.is_empty() {
        return;
    }
    state.pulls_request = state.pulls_request.wrapping_add(1);
    let request = state.pulls_request;
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.pulls_loading = true;
    state.pulls_error.clear();
    let cursor = state.pulls_cursors.get(state.pulls_page).cloned().flatten();
    let _ = rune::task::spawn("github pull requests", move || {
        let result = Client::new(token)
            .graphql(
                PULLS_QUERY,
                json!({ "q": "is:pr is:open user:@me", "after": cursor }),
            )
            .map(|data| {
                let search = &data["search"];
                (
                    parse_pull_requests(&data),
                    search["issueCount"].as_u64().unwrap_or(0) as usize,
                    search["pageInfo"]["hasNextPage"].as_bool().unwrap_or(false),
                    search["pageInfo"]["endCursor"].as_str().map(str::to_string),
                )
            });
        handle.update_if(move |state, _| {
            if state.session_id != session || state.pulls_request != request {
                return false;
            }
            state.pulls_loading = false;
            match result {
                Ok((pulls, total, has_next, end_cursor)) => {
                    state.pulls_total = total;
                    state.pulls_has_next = has_next;
                    state.pulls_end_cursor = end_cursor;
                    state.pulls = Some(pulls);
                }
                Err(error) => state.pulls_error = error,
            }
            true
        });
    });
}

pub fn refresh_pull_requests(state: &mut State) {
    state.pulls_page = 0;
    state.pulls_cursors = vec![None];
    state.pulls_has_next = false;
    state.pulls_end_cursor = None;
    fetch_pull_requests(state);
}

pub fn next_pull_page(state: &mut State) {
    if !state.pulls_has_next || state.pulls_loading {
        return;
    }
    let Some(end_cursor) = state.pulls_end_cursor.clone() else {
        return;
    };
    let next_page = state.pulls_page + 1;
    if state.pulls_cursors.len() <= next_page {
        state.pulls_cursors.push(Some(end_cursor));
    }
    state.pulls_page = next_page;
    fetch_pull_requests(state);
}

pub fn previous_pull_page(state: &mut State) {
    if state.pulls_page == 0 || state.pulls_loading {
        return;
    }
    state.pulls_page -= 1;
    fetch_pull_requests(state);
}

pub fn fetch_issues(state: &mut State) {
    if state.token.is_empty() {
        return;
    }
    state.issues_request = state.issues_request.wrapping_add(1);
    let request = state.issues_request;
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.issues_loading = true;
    state.issues_error.clear();
    let cursor = state
        .issues_cursors
        .get(state.issues_page)
        .cloned()
        .flatten();
    let _ = rune::task::spawn("github issues", move || {
        let result = Client::new(token)
            .graphql(
                ISSUES_QUERY,
                json!({ "q": "is:issue is:open user:@me", "after": cursor }),
            )
            .map(|data| {
                let search = &data["search"];
                (
                    parse_issues(&data),
                    search["issueCount"].as_u64().unwrap_or(0) as usize,
                    search["pageInfo"]["hasNextPage"].as_bool().unwrap_or(false),
                    search["pageInfo"]["endCursor"].as_str().map(str::to_string),
                )
            });
        handle.update_if(move |state, _| {
            if state.session_id != session || state.issues_request != request {
                return false;
            }
            state.issues_loading = false;
            match result {
                Ok((issues, total, has_next, end_cursor)) => {
                    state.issues_total = total;
                    state.issues_has_next = has_next;
                    state.issues_end_cursor = end_cursor;
                    state.issues = Some(issues);
                }
                Err(error) => state.issues_error = error,
            }
            true
        });
    });
}

pub fn refresh_issues(state: &mut State) {
    state.issues_page = 0;
    state.issues_cursors = vec![None];
    state.issues_has_next = false;
    state.issues_end_cursor = None;
    fetch_issues(state);
}

pub fn next_issue_page(state: &mut State) {
    if !state.issues_has_next || state.issues_loading {
        return;
    }
    let Some(end_cursor) = state.issues_end_cursor.clone() else {
        return;
    };
    let next_page = state.issues_page + 1;
    if state.issues_cursors.len() <= next_page {
        state.issues_cursors.push(Some(end_cursor));
    }
    state.issues_page = next_page;
    fetch_issues(state);
}

pub fn previous_issue_page(state: &mut State) {
    if state.issues_page == 0 || state.issues_loading {
        return;
    }
    state.issues_page -= 1;
    fetch_issues(state);
}

fn repo_runs(token: &str, repo: &str) -> Vec<ActionRun> {
    let client = Client::new(token);
    let path = format!("/repos/{repo}/actions/runs?per_page=15");
    let Ok(value) = client.rest("GET", &path, None) else {
        return Vec::new();
    };
    value["workflow_runs"]
        .as_array()
        .map(|runs| {
            runs.iter()
                .filter(|run| {
                    run["status"]
                        .as_str()
                        .is_some_and(ActionRun::is_active_status)
                })
                .map(|run| ActionRun {
                    id: run["id"].as_u64().unwrap_or(0),
                    repo: repo.into(),
                    name: run["name"].as_str().unwrap_or("Workflow").into(),
                    title: run["display_title"].as_str().unwrap_or_default().into(),
                    status: run["status"].as_str().unwrap_or_default().into(),
                    url: run["html_url"].as_str().unwrap_or_default().into(),
                    created_at: run["created_at"].as_str().unwrap_or_default().into(),
                    branch: run["head_branch"].as_str().unwrap_or_default().into(),
                    event: run["event"].as_str().unwrap_or_default().into(),
                    attempt: run["run_attempt"].as_u64().unwrap_or(1),
                    runners: Vec::new(),
                })
                .collect()
        })
        .unwrap_or_default()
}

fn fill_runner_labels(token: &str, run: &mut ActionRun) {
    let client = Client::new(token);
    let path = format!(
        "/repos/{}/actions/runs/{}/jobs?per_page=100",
        run.repo, run.id
    );
    let Ok(value) = client.rest("GET", &path, None) else {
        return;
    };
    let mut counts = std::collections::HashMap::<String, u64>::new();
    if let Some(jobs) = value["jobs"].as_array() {
        for job in jobs {
            if let Some(labels) = job["labels"].as_array() {
                for label in labels.iter().filter_map(serde_json::Value::as_str) {
                    *counts.entry(label.into()).or_default() += 1;
                }
            }
        }
    }
    run.runners = counts.into_iter().collect();
    run.runners.sort_by(|a, b| a.0.cmp(&b.0));
}

fn fetch_actions_sync(token: &str) -> Result<Vec<ActionRun>, String> {
    let client = Client::new(token);
    let repos_value = client.rest(
        "GET",
        "/user/repos?per_page=100&sort=pushed&direction=desc&affiliation=owner",
        None,
    )?;
    let repos: Vec<String> = repos_value
        .as_array()
        .map(|repos| {
            repos
                .iter()
                .filter_map(|repo| repo["full_name"].as_str().map(str::to_string))
                .collect()
        })
        .unwrap_or_default();

    let mut runs = Vec::new();
    for batch in repos.chunks(8) {
        let mut batched = thread::scope(|scope| {
            let handles: Vec<_> = batch
                .iter()
                .map(|repo| {
                    let token = token.to_string();
                    let repo = repo.clone();
                    scope.spawn(move || repo_runs(&token, &repo))
                })
                .collect();
            handles
                .into_iter()
                .map(|handle| handle.join().unwrap_or_default())
                .collect::<Vec<_>>()
        });
        for repo_runs in batched.drain(..) {
            runs.extend(repo_runs);
        }
    }
    for run in &mut runs {
        fill_runner_labels(token, run);
    }
    runs.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(runs)
}

pub fn fetch_actions(state: &mut State) {
    if state.token.is_empty() {
        return;
    }
    state.actions_request = state.actions_request.wrapping_add(1);
    let request = state.actions_request;
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.actions_loading = true;
    state.actions_error.clear();
    let _ = rune::task::spawn("github actions", move || {
        let result = fetch_actions_sync(&token);
        handle.update_if(move |state, _| {
            if state.session_id != session || state.actions_request != request {
                return false;
            }
            state.actions_loading = false;
            match result {
                Ok(runs) => state.actions = Some(runs),
                Err(error) => state.actions_error = error,
            }
            true
        });
    });
}

fn repo_artifacts(token: &str, repo: &str) -> Vec<Artifact> {
    let client = Client::new(token);
    let first_path = format!("/repos/{repo}/actions/artifacts?per_page=100&page=1");
    let Ok(first) = client.rest("GET", &first_path, None) else {
        return Vec::new();
    };
    let mut artifacts = parse_artifacts(&first, repo);
    let total = first["total_count"]
        .as_u64()
        .unwrap_or(artifacts.len() as u64)
        .max(artifacts.len() as u64);
    let pages = total.saturating_add(99) / 100;
    for page in 2..=pages {
        let path = format!("/repos/{repo}/actions/artifacts?per_page=100&page={page}");
        let Ok(value) = client.rest("GET", &path, None) else {
            break;
        };
        let page_artifacts = parse_artifacts(&value, repo);
        let count = page_artifacts.len();
        artifacts.extend(page_artifacts);
        if count < 100 {
            break;
        }
    }
    artifacts
}

fn fetch_artifacts_sync(token: &str) -> Result<Vec<Artifact>, String> {
    let client = Client::new(token);
    let repos_value = client.rest(
        "GET",
        "/user/repos?per_page=100&sort=pushed&direction=desc&affiliation=owner",
        None,
    )?;
    let repos: Vec<String> = repos_value
        .as_array()
        .map(|repos| {
            repos
                .iter()
                .filter_map(|repo| repo["full_name"].as_str().map(str::to_string))
                .collect()
        })
        .unwrap_or_default();

    let mut artifacts = Vec::new();
    for batch in repos.chunks(8) {
        let mut batched = thread::scope(|scope| {
            let handles: Vec<_> = batch
                .iter()
                .map(|repo| {
                    let token = token.to_string();
                    let repo = repo.clone();
                    scope.spawn(move || repo_artifacts(&token, &repo))
                })
                .collect();
            handles
                .into_iter()
                .map(|handle| handle.join().unwrap_or_default())
                .collect::<Vec<_>>()
        });
        for repo_artifacts in batched.drain(..) {
            artifacts.extend(repo_artifacts);
        }
    }
    artifacts.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(artifacts)
}

pub fn fetch_artifacts(state: &mut State) {
    if state.token.is_empty() {
        return;
    }
    state.artifacts_request = state.artifacts_request.wrapping_add(1);
    let request = state.artifacts_request;
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.artifacts_loading = true;
    state.artifacts_error.clear();
    let _ = rune::task::spawn("github artifacts", move || {
        let result = fetch_artifacts_sync(&token);
        handle.update_if(move |state, _| {
            if state.session_id != session || state.artifacts_request != request {
                return false;
            }
            state.artifacts_loading = false;
            match result {
                Ok(artifacts) => state.artifacts = Some(artifacts),
                Err(error) => state.artifacts_error = error,
            }
            true
        });
    });
}

fn repo_releases(token: &str, repo: &str) -> Vec<Release> {
    let client = Client::new(token);
    let mut releases = Vec::new();
    for page in 1..=10 {
        let path = format!("/repos/{repo}/releases?per_page=100&page={page}");
        let Ok(value) = client.rest("GET", &path, None) else {
            break;
        };
        let page_releases = parse_releases(&value, repo);
        let count = page_releases.len();
        releases.extend(page_releases);
        if count < 100 {
            break;
        }
    }
    releases
}

fn fetch_releases_sync(token: &str) -> Result<Vec<Release>, String> {
    let client = Client::new(token);
    let repos_value = client.rest(
        "GET",
        "/user/repos?per_page=100&sort=pushed&direction=desc&affiliation=owner",
        None,
    )?;
    let repos: Vec<String> = repos_value
        .as_array()
        .map(|repos| {
            repos
                .iter()
                .filter_map(|repo| repo["full_name"].as_str().map(str::to_string))
                .collect()
        })
        .unwrap_or_default();

    let mut releases = Vec::new();
    for batch in repos.chunks(8) {
        let mut batched = thread::scope(|scope| {
            let handles: Vec<_> = batch
                .iter()
                .map(|repo| {
                    let token = token.to_string();
                    let repo = repo.clone();
                    scope.spawn(move || repo_releases(&token, &repo))
                })
                .collect();
            handles
                .into_iter()
                .map(|handle| handle.join().unwrap_or_default())
                .collect::<Vec<_>>()
        });
        for repo_releases in batched.drain(..) {
            releases.extend(repo_releases);
        }
    }
    releases.sort_by(|a, b| b.sort_timestamp().cmp(a.sort_timestamp()));
    Ok(releases)
}

pub fn fetch_releases(state: &mut State) {
    if state.token.is_empty() {
        return;
    }
    state.releases_request = state.releases_request.wrapping_add(1);
    let request = state.releases_request;
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.releases_loading = true;
    state.releases_error.clear();
    let _ = rune::task::spawn("github releases", move || {
        let result = fetch_releases_sync(&token);
        handle.update_if(move |state, _| {
            if state.session_id != session || state.releases_request != request {
                return false;
            }
            state.releases_loading = false;
            match result {
                Ok(releases) => state.releases = Some(releases),
                Err(error) => state.releases_error = error,
            }
            true
        });
    });
}

pub fn fetch_wrapped(state: &mut State) {
    if state.token.is_empty() {
        return;
    }
    state.wrapped_request = state.wrapped_request.wrapping_add(1);
    let request = state.wrapped_request;
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.wrapped_loading = true;
    state.wrapped_error.clear();
    let _ = rune::task::spawn("github wrapped", move || {
        let result = Client::new(token)
            .graphql(WRAPPED_QUERY, json!({}))
            .and_then(|data| compute_wrapped(&data));
        handle.update_if(move |state, _| {
            if state.session_id != session || state.wrapped_request != request {
                return false;
            }
            state.wrapped_loading = false;
            match result {
                Ok(stats) => state.wrapped = Some(stats),
                Err(error) => state.wrapped_error = error,
            }
            true
        });
    });
}

pub fn refresh_current(state: &mut State) {
    match state.view {
        crate::state::View::Repositories => fetch_repositories(state),
        crate::state::View::PullRequests => refresh_pull_requests(state),
        crate::state::View::Issues => refresh_issues(state),
        crate::state::View::Actions => fetch_actions(state),
        crate::state::View::Artifacts => fetch_artifacts(state),
        crate::state::View::Releases => fetch_releases(state),
        crate::state::View::Wrapped => fetch_wrapped(state),
        crate::state::View::Overview => load_all(state),
        crate::state::View::Following | crate::state::View::Cron => {}
    }
}

pub fn merge_pull_request(state: &mut State, index: usize) {
    let Some(pull) = state
        .pulls
        .as_ref()
        .and_then(|pulls| pulls.get(index))
        .cloned()
    else {
        return;
    };
    let key = pull.key();
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.merging = Some(key.clone());
    state.merge_results.insert(
        key.clone(),
        MergeResult {
            ok: false,
            message: "merging…".into(),
        },
    );
    let _ = rune::task::spawn("github squash merge", move || {
        let path = format!("/repos/{}/pulls/{}/merge", pull.repository, pull.number);
        let result =
            Client::new(token).rest("PUT", &path, Some(json!({ "merge_method": "squash" })));
        handle.update_if(move |state, _| {
            if state.session_id != session {
                return false;
            }
            state.merging = None;
            let merge = match result {
                Ok(value) => (
                    value["merged"].as_bool().unwrap_or(false),
                    value["message"]
                        .as_str()
                        .unwrap_or("merge failed")
                        .to_string(),
                ),
                Err(error) => (false, error),
            };
            state.merge_results.insert(
                key.clone(),
                MergeResult {
                    ok: merge.0,
                    message: merge.1.clone(),
                },
            );
            if merge.0 {
                if let Some(pulls) = &mut state.pulls {
                    pulls.retain(|item| item.key() != key);
                }
                state.pulls_total = state.pulls_total.saturating_sub(1);
                state.notice = format!("Merged {key}");
            } else {
                state.notice = format!("{key}: {}", merge.1);
            }
            true
        });
    });
}

pub fn close_issue(state: &mut State, index: usize, reason: &'static str) {
    let Some(issue) = state
        .issues
        .as_ref()
        .and_then(|issues| issues.get(index))
        .cloned()
    else {
        return;
    };
    let key = issue.key();
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.closing = Some(key.clone());
    state.issue_results.insert(
        key.clone(),
        MergeResult {
            ok: false,
            message: "closing…".into(),
        },
    );
    let _ = rune::task::spawn("github issue close", move || {
        let path = format!("/repos/{}/issues/{}", issue.repository, issue.number);
        let result = Client::new(token).rest(
            "PATCH",
            &path,
            Some(json!({ "state": "closed", "state_reason": reason })),
        );
        handle.update_if(move |state, _| {
            if state.session_id != session {
                return false;
            }
            state.closing = None;
            let close = match result {
                Ok(value) => {
                    let closed = value["state"]
                        .as_str()
                        .is_some_and(|state| state.eq_ignore_ascii_case("closed"));
                    (
                        closed,
                        if closed {
                            if reason == "not_planned" {
                                "closed as not planned".to_string()
                            } else {
                                "closed as completed".to_string()
                            }
                        } else {
                            "not closed".to_string()
                        },
                    )
                }
                Err(error) => (false, error),
            };
            state.issue_results.insert(
                key.clone(),
                MergeResult {
                    ok: close.0,
                    message: close.1.clone(),
                },
            );
            if close.0 {
                if let Some(issues) = &mut state.issues {
                    issues.retain(|item| item.key() != key);
                }
                state.issues_total = state.issues_total.saturating_sub(1);
                state.notice = format!("Closed {key}");
            } else {
                state.notice = format!("{key}: {}", close.1);
            }
            true
        });
    });
}

pub fn delete_artifact(state: &mut State, index: usize) {
    let Some(artifact) = state
        .artifacts
        .as_ref()
        .and_then(|artifacts| artifacts.get(index))
        .cloned()
    else {
        return;
    };
    let key = artifact.key();
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.artifact_delete_confirmation = None;
    state.deleting_artifact = Some(key.clone());
    state.artifact_results.insert(
        key.clone(),
        MergeResult {
            ok: false,
            message: "deleting…".into(),
        },
    );
    let _ = rune::task::spawn("github artifact delete", move || {
        let path = format!("/repos/{}/actions/artifacts/{}", artifact.repo, artifact.id);
        let result = Client::new(token).rest("DELETE", &path, None);
        handle.update_if(move |state, _| {
            if state.session_id != session {
                return false;
            }
            state.deleting_artifact = None;
            match result {
                Ok(_) => {
                    if let Some(artifacts) = &mut state.artifacts {
                        artifacts.retain(|item| item.key() != key);
                    }
                    state.artifact_results.remove(&key);
                    state.notice = format!("Deleted artifact {key}");
                }
                Err(error) => {
                    state.artifact_results.insert(
                        key.clone(),
                        MergeResult {
                            ok: false,
                            message: error.clone(),
                        },
                    );
                    state.notice = format!("{key}: {error}");
                }
            }
            true
        });
    });
}

pub fn delete_release(state: &mut State, index: usize) {
    let Some(release) = state
        .releases
        .as_ref()
        .and_then(|releases| releases.get(index))
        .cloned()
    else {
        return;
    };
    let key = release.key();
    let session = state.session_id;
    let token = state.token.clone();
    let Some(handle) = state.handle.clone() else {
        return;
    };
    state.release_delete_confirmation = None;
    state.deleting_release = Some(key.clone());
    state.release_results.insert(
        key.clone(),
        MergeResult {
            ok: false,
            message: "deleting…".into(),
        },
    );
    let _ = rune::task::spawn("github release delete", move || {
        let path = format!("/repos/{}/releases/{}", release.repo, release.id);
        let result = Client::new(token).rest("DELETE", &path, None);
        handle.update_if(move |state, _| {
            if state.session_id != session {
                return false;
            }
            state.deleting_release = None;
            match result {
                Ok(_) => {
                    if let Some(releases) = &mut state.releases {
                        releases.retain(|item| item.key() != key);
                    }
                    state.release_results.remove(&key);
                    state.notice = format!("Deleted release {key}");
                }
                Err(error) => {
                    state.release_results.insert(
                        key.clone(),
                        MergeResult {
                            ok: false,
                            message: error.clone(),
                        },
                    );
                    state.notice = format!("{key}: {error}");
                }
            }
            true
        });
    });
}
