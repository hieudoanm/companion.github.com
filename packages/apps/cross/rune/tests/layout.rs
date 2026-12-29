use github_companion_rune::models::{
    ActionRun, Artifact, ContributionDay, Issue, LanguageBytes, PullRequest, Release, Repository,
    WrappedRepo, WrappedStats,
};
use github_companion_rune::state::{Screen, State, View};
use github_companion_rune::{theme, view};

fn runtime_view(s: &State, _: &mut rune::Cx<State>) -> rune::El {
    let kit = theme::github_kit(true);
    view::view(s, &kit)
}

fn long_state() -> State {
    let long = "averyveryveryveryveryveryveryveryveryveryveryveryveryverylongnameaveryveryveryveryveryveryveryveryveryveryveryveryveryverylongname";
    let mut state = State::empty();
    state.screen = Screen::Main;
    state.viewer_login = long.into();
    state.repos = Some(vec![Repository {
        name_with_owner: format!("{long}/{long}"),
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
        title: long.into(),
        url: "https://github.com/octocat/companion/pull/1".into(),
        mergeable: "MERGEABLE".into(),
        author: long.into(),
        repository: format!("{long}/{long}"),
        head_ref: long.into(),
        base_ref: "main".into(),
        ci_state: Some("SUCCESS".into()),
        ..PullRequest::default()
    }]);
    state.issues = Some(vec![Issue {
        number: 7,
        title: long.into(),
        url: "https://github.com/octocat/companion/issues/7".into(),
        state: "OPEN".into(),
        author: long.into(),
        repository: format!("{long}/{long}"),
        labels: vec![long.into(), "bug".into(), "desktop".into()],
        comments: 20,
        ..Issue::default()
    }]);
    state.actions = Some(vec![ActionRun {
        id: 1,
        repo: format!("{long}/{long}"),
        name: long.into(),
        title: long.into(),
        status: "in_progress".into(),
        url: "https://github.com/octocat/companion/actions/runs/1".into(),
        branch: long.into(),
        event: "pull_request".into(),
        runners: vec![
            ("macos-latest".into(), 2),
            ("ubuntu-latest".into(), 2),
            ("windows-latest".into(), 2),
        ],
        ..ActionRun::default()
    }]);
    state.artifacts = Some(vec![Artifact {
        id: 123,
        repo: format!("{long}/{long}"),
        name: long.into(),
        size_in_bytes: 1_572_864,
        run_id: 1,
        run_url: "https://github.com/octocat/companion/actions/runs/1".into(),
        branch: long.into(),
        expired: false,
        created_at: "2026-01-02T03:04:05Z".into(),
        expires_at: "2026-02-01T03:04:05Z".into(),
        digest: long.into(),
        ..Artifact::default()
    }]);
    state.releases = Some(vec![Release {
        id: 321,
        repo: format!("{long}/{long}"),
        tag_name: long.into(),
        name: long.into(),
        url: "https://github.com/octocat/companion/releases/tag/long".into(),
        prerelease: true,
        created_at: "2026-01-01T03:04:05Z".into(),
        published_at: "2026-01-02T03:04:05Z".into(),
        target_commitish: long.into(),
        author: long.into(),
        asset_count: 2,
        asset_bytes: 1_572_864,
        download_count: 27,
        ..Release::default()
    }]);
    state.wrapped = Some(WrappedStats {
        login: long.into(),
        name: Some(long.into()),
        total_contributions: 100,
        active_days: 10,
        longest_streak: 5,
        commits: 80,
        pull_requests: 10,
        reviews: 4,
        issues: 6,
        badges: vec![long.into()],
        days: (0..364)
            .map(|day| ContributionDay {
                date: format!("2026-01-{:02}", day % 28 + 1),
                count: day % 9,
            })
            .collect(),
        top_repos: vec![WrappedRepo {
            name: long.into(),
            stars: 100,
            total: 80,
            ..WrappedRepo::default()
        }],
        languages: vec![LanguageBytes {
            name: long.into(),
            bytes: 1024,
        }],
        ..WrappedStats::default()
    });
    state
}

#[test]
fn main_views_keep_long_content_within_parent_bounds() {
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
        let mut state = long_state();
        state.view = app_view;
        let mut rt = rune::Runtime::new(
            state,
            runtime_view,
            (980.0, 640.0),
            rune::Env::new(true, 1.0),
        );
        rt.frame(0.0);
        let mut reports = Vec::new();
        let mut nodes = Vec::new();
        rt.visit_layout(|node| nodes.push(*node));
        let by_id = nodes
            .iter()
            .map(|node| (node.id, *node))
            .collect::<std::collections::HashMap<_, _>>();
        for node in &nodes {
            if let Some(parent_id) = node.parent_id
                && let Some(parent) = by_id.get(&parent_id)
            {
                let right = node.rect[0] + node.rect[2];
                let parent_right = parent.rect[0] + parent.rect[2];
                if right > parent_right + 0.5 && !parent.clips {
                    reports.push(format!(
                        "parent overflow child={node:?} parent={parent:?} right={right} parent_right={parent_right}"
                    ));
                }
            }
        }
        for element in rt.elements() {
            let right = element.rect[0] + element.rect[2];
            if right > 980.5 {
                reports.push(format!(
                    "window overflow path={} key={:?} text={:?} rect={:?} right={right}",
                    element.path, element.key, element.text, element.rect
                ));
            }
            if let Some([text_w, _]) = element.text_size {
                let available = element.rect[2] - element.inset[0] - element.inset[2];
                if text_w > available + 0.5 && !element.truncate && !element.wrap {
                    reports.push(format!(
                        "unmanaged text path={} key={:?} text={:?} rect={:?} inset={:?} text_w={text_w} available={available}",
                        element.path, element.key, element.text, element.rect, element.inset
                    ));
                }
            }
        }
        assert!(reports.is_empty(), "{app_view:?}:\n{}", reports.join("\n"));
    }
}
