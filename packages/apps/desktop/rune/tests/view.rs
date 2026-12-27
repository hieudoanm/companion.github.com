use github_companion_rune::models::{
    ActionRun, Artifact, Issue, PullRequest, Release, Repository, WrappedStats,
};
use github_companion_rune::state::{Screen, State, View};
use github_companion_rune::views::actions::group_action_runs;
use github_companion_rune::views::artifacts::group_artifact_indexes;
use github_companion_rune::{theme, view};

fn main_state() -> State {
    let mut state = State::empty();
    state.screen = Screen::Main;
    state.viewer_login = "octocat".into();
    state.repos = Some(vec![Repository {
        name_with_owner: "octocat/companion".into(),
        url: "https://github.com/octocat/companion".into(),
        stars: 10,
        forks: 2,
        issues: 1,
        pull_requests: 1,
        ci_state: Some("SUCCESS".into()),
        ..Repository::default()
    }]);
    state.pulls = Some(vec![PullRequest {
        number: 1,
        title: "Add Rune app".into(),
        url: "https://github.com/octocat/companion/pull/1".into(),
        mergeable: "MERGEABLE".into(),
        author: "octocat".into(),
        repository: "octocat/companion".into(),
        head_ref: "rune".into(),
        base_ref: "main".into(),
        ci_state: Some("SUCCESS".into()),
        ..PullRequest::default()
    }]);
    state.issues = Some(vec![Issue {
        number: 7,
        title: "Manage open issues".into(),
        url: "https://github.com/octocat/companion/issues/7".into(),
        state: "OPEN".into(),
        author: "octocat".into(),
        repository: "octocat/companion".into(),
        labels: vec!["desktop".into()],
        comments: 2,
        ..Issue::default()
    }]);
    state.actions = Some(vec![ActionRun {
        id: 1,
        repo: "octocat/companion".into(),
        name: "CI".into(),
        title: "Build".into(),
        status: "in_progress".into(),
        url: "https://github.com/octocat/companion/actions/runs/1".into(),
        branch: "main".into(),
        event: "push".into(),
        runners: vec![("macos-latest".into(), 1)],
        ..ActionRun::default()
    }]);
    state.artifacts = Some(vec![Artifact {
        id: 9,
        repo: "octocat/companion".into(),
        name: "coverage-report".into(),
        size_in_bytes: 1_572_864,
        run_id: 1,
        run_url: "https://github.com/octocat/companion/actions/runs/1".into(),
        branch: "main".into(),
        expired: false,
        created_at: "2026-01-02T03:04:05Z".into(),
        expires_at: "2026-02-01T03:04:05Z".into(),
        digest: "sha256:abcdef".into(),
        ..Artifact::default()
    }]);
    state.releases = Some(vec![Release {
        id: 21,
        repo: "octocat/companion".into(),
        tag_name: "v1.2.0".into(),
        name: "Companion v1.2".into(),
        url: "https://github.com/octocat/companion/releases/tag/v1.2.0".into(),
        prerelease: true,
        created_at: "2026-01-01T03:04:05Z".into(),
        published_at: "2026-01-02T03:04:05Z".into(),
        target_commitish: "release/1.2".into(),
        author: "octocat".into(),
        asset_count: 2,
        asset_bytes: 1_572_864,
        download_count: 27,
        ..Release::default()
    }]);
    state.wrapped = Some(WrappedStats {
        login: "octocat".into(),
        total_contributions: 100,
        active_days: 10,
        longest_streak: 5,
        commits: 80,
        pull_requests: 10,
        reviews: 4,
        issues: 6,
        badges: vec!["Weekly Regular".into()],
        ..WrappedStats::default()
    });
    state
}

#[test]
fn kits_build_for_both_modes() {
    let _dark = theme::github_kit(true);
    let _light = theme::github_kit(false);
}

#[test]
fn connect_view_builds() {
    let state = State::empty();
    let kit = theme::github_kit(true);
    let _tree = view::view(&state, &kit);
}

#[test]
fn every_main_view_builds_in_both_modes() {
    for app_view in [
        View::Overview,
        View::Repositories,
        View::PullRequests,
        View::Issues,
        View::Actions,
        View::Artifacts,
        View::Releases,
        View::Cron,
        View::Wrapped,
        View::Following,
    ] {
        for dark in [true, false] {
            let mut state = main_state();
            state.view = app_view;
            let kit = theme::github_kit(dark);
            let _tree = view::view(&state, &kit);
        }
    }
}

#[test]
fn filtered_dashboard_views_build_with_matches_and_empty_results() {
    for query in ["companion", "missing"] {
        for app_view in [
            View::Repositories,
            View::PullRequests,
            View::Issues,
            View::Actions,
            View::Artifacts,
            View::Releases,
        ] {
            let mut state = main_state();
            state.view = app_view;
            match app_view {
                View::Repositories => state.repos_filter.text = query.into(),
                View::PullRequests => state.pulls_filter.text = query.into(),
                View::Issues => state.issues_filter.text = query.into(),
                View::Actions => state.actions_filter.text = query.into(),
                View::Artifacts => state.artifacts_filter.text = query.into(),
                View::Releases => state.releases_filter.text = query.into(),
                _ => {}
            }
            let kit = theme::github_kit(true);
            let _tree = view::view(&state, &kit);
        }
    }
}

#[test]
fn action_groups_sort_repositories_and_newest_runs() {
    let run = |repository: &str, id: u64, created_at: &str| ActionRun {
        id,
        repo: repository.into(),
        created_at: created_at.into(),
        ..ActionRun::default()
    };
    let zed_old = run("owner/zed", 1, "2026-01-01T00:00:00Z");
    let alpha_old = run("owner/alpha", 2, "2026-01-01T00:00:00Z");
    let zed_new = run("owner/zed", 3, "2026-01-03T00:00:00Z");
    let alpha_new = run("owner/alpha", 4, "2026-01-02T00:00:00Z");
    let runs = [&zed_old, &alpha_old, &zed_new, &alpha_new];

    let groups = group_action_runs(&runs);

    assert_eq!(
        groups
            .iter()
            .map(|(repo, grouped)| {
                (*repo, grouped.iter().map(|run| run.id).collect::<Vec<_>>())
            })
            .collect::<Vec<_>>(),
        vec![("owner/alpha", vec![4, 2]), ("owner/zed", vec![3, 1])]
    );
}

#[test]
fn artifact_groups_sort_repositories_and_newest_artifacts() {
    let artifact = |repository: &str, id: u64, created_at: &str| Artifact {
        id,
        repo: repository.into(),
        created_at: created_at.into(),
        ..Artifact::default()
    };
    let artifacts = vec![
        artifact("owner/zed", 1, "2026-01-01T00:00:00Z"),
        artifact("owner/alpha", 2, "2026-01-01T00:00:00Z"),
        artifact("owner/zed", 3, "2026-01-03T00:00:00Z"),
        artifact("owner/alpha", 4, "2026-01-02T00:00:00Z"),
    ];

    let indexes: Vec<usize> = (0..artifacts.len()).collect();
    let groups = group_artifact_indexes(&artifacts, &indexes);

    assert_eq!(
        groups,
        vec![("owner/alpha", vec![3, 1]), ("owner/zed", vec![2, 0])]
    );
}
