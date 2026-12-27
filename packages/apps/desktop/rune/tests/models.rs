use github_companion_rune::models::{
    ActionRun, Artifact, ContributionDay, Issue, PullRequest, Release, Repository, compute_wrapped,
    epoch_day, format_bytes, format_compact, parse_artifacts, parse_issues, parse_pull_requests,
    parse_releases, parse_repositories, streaks, time_ago, time_until,
};
use serde_json::json;

#[test]
fn parses_repositories_and_ci_state() {
    let data = json!({
        "viewer": {
            "repositories": {
                "nodes": [
                    {
                        "nameWithOwner": "me/b",
                        "url": "https://github.com/me/b",
                        "homepageUrl": "https://b.example",
                        "isPrivate": false,
                        "stargazerCount": 2,
                        "forkCount": 1,
                        "issues": { "totalCount": 3 },
                        "pullRequests": { "totalCount": 4 },
                        "defaultBranchRef": { "target": { "statusCheckRollup": { "state": "SUCCESS" } } }
                    },
                    {
                        "nameWithOwner": "me/a",
                        "url": "https://github.com/me/a",
                        "homepageUrl": null,
                        "isPrivate": true,
                        "stargazerCount": 10,
                        "forkCount": 5,
                        "issues": { "totalCount": 1 },
                        "pullRequests": { "totalCount": 2 },
                        "defaultBranchRef": null
                    }
                ]
            }
        }
    });
    let repos = parse_repositories(&data);
    assert_eq!(repos.len(), 2);
    assert_eq!(repos[0].name_with_owner, "me/a");
    assert!(repos[0].is_private);
    assert_eq!(repos[0].stars, 10);
    assert_eq!(repos[1].ci_state.as_deref(), Some("SUCCESS"));
    assert_eq!(repos[1].homepage_url.as_deref(), Some("https://b.example"));
}

#[test]
fn parses_pull_requests_and_mergeability() {
    let data = json!({
        "search": {
            "nodes": [{
                "number": 42,
                "title": "Fix CI",
                "url": "https://github.com/me/a/pull/42",
                "isDraft": false,
                "mergeable": "MERGEABLE",
                "reviewDecision": "APPROVED",
                "updatedAt": "2026-01-02T03:04:05Z",
                "author": { "login": "octocat" },
                "repository": { "nameWithOwner": "me/a" },
                "headRefName": "fix-ci",
                "baseRefName": "main",
                "commits": { "nodes": [{ "commit": { "statusCheckRollup": { "state": "SUCCESS" } } }] }
            }]
        }
    });
    let pulls = parse_pull_requests(&data);
    assert_eq!(pulls.len(), 1);
    assert_eq!(pulls[0].key(), "me/a#42");
    assert_eq!(pulls[0].ci_state.as_deref(), Some("SUCCESS"));
    assert!(pulls[0].can_merge());
}

#[test]
fn parses_issues_with_labels_and_comment_counts() {
    let data = json!({
        "search": {
            "nodes": [{
                "number": 17,
                "title": "Triage desktop issue management",
                "url": "https://github.com/me/a/issues/17",
                "state": "OPEN",
                "updatedAt": "2026-01-02T03:04:05Z",
                "author": { "login": "octocat" },
                "repository": { "nameWithOwner": "me/a" },
                "comments": { "totalCount": 3 },
                "labels": { "nodes": [{ "name": "bug", "color": "d73a4a" }, { "name": "desktop", "color": "0969da" }, null] }
            }, null]
        }
    });
    let issues = parse_issues(&data);
    assert_eq!(issues.len(), 1);
    assert_eq!(issues[0].key(), "me/a#17");
    assert_eq!(issues[0].state, "OPEN");
    assert_eq!(issues[0].labels, vec!["bug", "desktop"]);
    assert_eq!(issues[0].comments, 3);
}

#[test]
fn parses_artifacts_with_run_metadata() {
    let data = json!({
        "total_count": 2,
        "artifacts": [{
            "id": 123,
            "name": "coverage-report",
            "size_in_bytes": 1_572_864,
            "url": "https://api.github.com/repos/me/a/actions/artifacts/123",
            "expired": false,
            "created_at": "2026-01-02T03:04:05Z",
            "expires_at": "2026-02-01T03:04:05Z",
            "digest": "sha256:abcdef",
            "workflow_run": {
                "id": 456,
                "head_branch": "feature/tests"
            }
        }, null]
    });
    let artifacts = parse_artifacts(&data, "me/a");
    assert_eq!(artifacts.len(), 1);
    assert_eq!(artifacts[0].key(), "me/a#123");
    assert_eq!(artifacts[0].name, "coverage-report");
    assert_eq!(artifacts[0].size_in_bytes, 1_572_864);
    assert_eq!(artifacts[0].run_id, 456);
    assert_eq!(
        artifacts[0].run_url,
        "https://github.com/me/a/actions/runs/456"
    );
    assert_eq!(artifacts[0].branch, "feature/tests");
    assert_eq!(artifacts[0].digest, "sha256:abcdef");
}

#[test]
fn parses_releases_with_asset_metadata() {
    let data = json!([{
        "id": 321,
        "tag_name": "v1.2.0",
        "name": "Desktop v1.2",
        "html_url": "https://github.com/me/a/releases/tag/v1.2.0",
        "draft": false,
        "prerelease": true,
        "created_at": "2026-01-01T03:04:05Z",
        "published_at": "2026-01-02T03:04:05Z",
        "target_commitish": "release/1.2",
        "author": { "login": "octocat" },
        "assets": [
            { "size": 1_048_576, "download_count": 20 },
            { "size": 524_288, "download_count": 7 }
        ]
    }, null]);
    let releases = parse_releases(&data, "me/a");
    assert_eq!(releases.len(), 1);
    assert_eq!(releases[0].key(), "me/a#321");
    assert_eq!(releases[0].title(), "Desktop v1.2");
    assert_eq!(releases[0].status(), "prerelease");
    assert_eq!(releases[0].sort_timestamp(), "2026-01-02T03:04:05Z");
    assert_eq!(releases[0].target_commitish, "release/1.2");
    assert_eq!(releases[0].author, "octocat");
    assert_eq!(releases[0].asset_count, 2);
    assert_eq!(releases[0].asset_bytes, 1_572_864);
    assert_eq!(releases[0].download_count, 27);
}

#[test]
fn search_matching_covers_each_dashboard_surface() {
    let repo = Repository {
        name_with_owner: "me/Companion".into(),
        homepage_url: Some("https://companion.example".into()),
        is_private: true,
        ..Repository::default()
    };
    assert!(repo.matches_search("companion.example"));
    assert!(repo.matches_search("PRIVATE"));
    assert!(!repo.matches_search("missing"));

    let pull = PullRequest {
        number: 42,
        title: "Fix desktop search".into(),
        author: "octocat".into(),
        repository: "me/companion".into(),
        head_ref: "search-ui".into(),
        base_ref: "main".into(),
        is_draft: true,
        ..PullRequest::default()
    };
    assert!(pull.matches_search("42"));
    assert!(pull.matches_search("#42"));
    assert!(pull.matches_search("search-ui"));
    assert!(pull.matches_search("draft"));
    assert!(!pull.matches_search("missing"));

    let issue = Issue {
        number: 7,
        title: "Filter issue rows".into(),
        author: "octocat".into(),
        repository: "me/companion".into(),
        labels: vec!["desktop".into()],
        ..Issue::default()
    };
    assert!(issue.matches_search("desktop"));
    assert!(issue.matches_search("#7"));
    assert!(issue.matches_search("filter"));
    assert!(!issue.matches_search("missing"));

    let run = ActionRun {
        repo: "me/companion".into(),
        name: "CI".into(),
        title: "Build desktop".into(),
        status: "in_progress".into(),
        branch: "main".into(),
        event: "push".into(),
        runners: vec![("macos-latest".into(), 2)],
        ..ActionRun::default()
    };
    assert!(run.matches_search("running"));
    assert!(run.matches_search("macos"));
    assert!(run.matches_search("push"));
    assert!(!run.matches_search("missing"));

    let artifact = Artifact {
        id: 123,
        repo: "me/companion".into(),
        name: "coverage-report".into(),
        size_in_bytes: 1_572_864,
        run_id: 456,
        branch: "main".into(),
        digest: "sha256:abcdef".into(),
        ..Artifact::default()
    };
    assert!(artifact.matches_search("coverage"));
    assert!(artifact.matches_search("companion"));
    assert!(artifact.matches_search("#123"));
    assert!(artifact.matches_search("456"));
    assert!(artifact.matches_search("active"));
    assert!(artifact.matches_search("sha256"));
    assert!(!artifact.matches_search("missing"));

    let release = Release {
        id: 321,
        repo: "me/companion".into(),
        tag_name: "v1.2.0".into(),
        name: "Desktop release".into(),
        target_commitish: "release/1.2".into(),
        author: "octocat".into(),
        prerelease: true,
        asset_count: 2,
        asset_bytes: 1_572_864,
        download_count: 27,
        ..Release::default()
    };
    assert!(release.matches_search("desktop"));
    assert!(release.matches_search("v1.2"));
    assert!(release.matches_search("#321"));
    assert!(release.matches_search("release/1.2"));
    assert!(release.matches_search("prerelease"));
    assert!(release.matches_search("1.5 MB"));
    assert!(!release.matches_search("missing"));
}

#[test]
fn date_math_and_streaks_are_correct() {
    assert_eq!(epoch_day("1970-01-01"), Some(0));
    assert_eq!(epoch_day("1970-01-02"), Some(1));
    assert_eq!(epoch_day("2024-02-29"), Some(19_782));
    assert_eq!(epoch_day("not-a-date"), None);

    let days = vec![
        ContributionDay {
            date: "2026-01-01".into(),
            count: 1,
        },
        ContributionDay {
            date: "2026-01-02".into(),
            count: 2,
        },
        ContributionDay {
            date: "2026-01-03".into(),
            count: 0,
        },
        ContributionDay {
            date: "2026-01-04".into(),
            count: 1,
        },
        ContributionDay {
            date: "2026-01-05".into(),
            count: 1,
        },
        ContributionDay {
            date: "2026-01-06".into(),
            count: 3,
        },
    ];
    assert_eq!(streaks(&days), (3, 3));
}

fn wrapped_fixture() -> serde_json::Value {
    json!({
        "viewer": {
            "login": "octocat",
            "name": "Octo Cat",
            "avatarUrl": "https://example.test/avatar.png",
            "followers": { "totalCount": 10 },
            "following": { "totalCount": 20 },
            "gists": { "totalCount": 3 },
            "repositories": { "totalCount": 30 },
            "contributionsCollection": {
                "contributionCalendar": {
                    "totalContributions": 1300,
                    "weeks": [{ "contributionDays": [
                        { "contributionCount": 1, "date": "2026-01-01" },
                        { "contributionCount": 9, "date": "2026-01-02" },
                        { "contributionCount": 2, "date": "2026-01-03" }
                    ] }]
                },
                "contributionYears": [2024, 2025, 2026],
                "totalRepositoryContributions": 4,
                "totalCommitContributions": 900,
                "totalPullRequestContributions": 60,
                "totalIssueContributions": 20,
                "totalPullRequestReviewContributions": 30,
                "commitContributionsByRepository": [{
                    "repository": { "nameWithOwner": "me/a", "stargazerCount": 7 },
                    "contributions": { "totalCount": 100 }
                }],
                "pullRequestContributionsByRepository": [{
                    "repository": { "nameWithOwner": "me/a", "stargazerCount": 7 },
                    "contributions": { "totalCount": 10 }
                }],
                "issueContributionsByRepository": [],
                "pullRequestReviewContributionsByRepository": []
            },
            "pullRequests": { "totalCount": 55 },
            "issues": { "totalCount": 15 },
            "recentRepos": { "nodes": [{
                "languages": { "edges": [
                    { "size": 1000, "node": { "name": "Rust" } },
                    { "size": 900, "node": { "name": "TypeScript" } },
                    { "size": 800, "node": { "name": "CSS" } }
                ] }
            }] }
        }
    })
}

#[test]
fn computes_wrapped_statistics() {
    let stats = compute_wrapped(&wrapped_fixture()).unwrap();
    assert_eq!(stats.login, "octocat");
    assert_eq!(stats.total_contributions, 1300);
    assert_eq!(stats.active_days, 3);
    assert_eq!(stats.best_day.as_ref().unwrap().count, 9);
    assert_eq!(stats.longest_streak, 3);
    assert_eq!(stats.current_streak, 3);
    assert_eq!(stats.commits, 900);
    assert_eq!(stats.pull_requests, 60);
    assert_eq!(stats.top_repos.len(), 1);
    assert_eq!(stats.top_repos[0].commits, 100);
    assert_eq!(stats.top_repos[0].prs, 10);
    assert_eq!(stats.top_repos[0].total, 110);
    assert_eq!(stats.languages.len(), 3);
    assert!(
        stats
            .badges
            .iter()
            .any(|badge| badge == "Power Contributor")
    );
    assert!(stats.badges.iter().any(|badge| badge == "PR Machine"));
    assert!(stats.badges.iter().any(|badge| badge == "Reviewer"));
}

#[test]
fn compact_format_is_stable() {
    assert_eq!(format_compact(999), "999");
    assert_eq!(format_compact(1_500), "1.5k");
    assert_eq!(format_compact(2_500_000), "2.5m");
    assert_eq!(format_bytes(999), "999 B");
    assert_eq!(format_bytes(1_536), "1.5 KB");
    assert_eq!(format_bytes(1_572_864), "1.5 MB");
}

#[test]
fn time_ago_formats_github_timestamps() {
    assert_eq!(time_ago("not-a-date", 0), "not-a-date");
    let epoch = github_companion_rune::models::iso_epoch_seconds("2026-01-02T00:00:00Z").unwrap();
    assert_eq!(time_ago("2026-01-02T00:00:00Z", epoch + 30), "30s ago");
    assert_eq!(time_ago("2026-01-02T00:00:00Z", epoch + 120), "2m ago");
    assert_eq!(time_ago("2026-01-02T00:00:00Z", epoch + 7_200), "2h ago");
    assert_eq!(time_ago("2026-01-02T00:00:00Z", epoch + 172_800), "2d ago");
    assert_eq!(time_until("not-a-date", 0), "not-a-date");
    assert_eq!(time_until("2026-01-02T00:00:00Z", epoch), "expired");
    assert_eq!(
        time_until("2026-01-02T00:00:00Z", epoch - 120),
        "expires in 2m"
    );
    assert_eq!(
        time_until("2026-01-02T00:00:00Z", epoch - 7_200),
        "expires in 2h"
    );
    assert_eq!(
        time_until("2026-01-02T00:00:00Z", epoch - 172_800),
        "expires in 2d"
    );
}
