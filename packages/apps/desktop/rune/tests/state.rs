use github_companion_rune::state::{MergeResult, Screen, State, View};

#[test]
fn empty_state_starts_on_connect() {
    let state = State::empty();
    assert_eq!(state.screen, Screen::Connect);
    assert_eq!(state.view, View::Overview);
    assert!(state.token_text().is_empty());
}

#[test]
fn reset_token_clears_remote_data() {
    let mut state = State::empty();
    state.screen = Screen::Main;
    state.token = "token".into();
    state.viewer_login = "octocat".into();
    state.repos = Some(Vec::new());
    state.pulls = Some(Vec::new());
    state.issues = Some(Vec::new());
    state.actions = Some(Vec::new());
    state.artifacts = Some(Vec::new());
    state.releases = Some(Vec::new());
    state.wrapped = Some(Default::default());
    state.repos_filter.text = "repo".into();
    state.pulls_filter.text = "pull".into();
    state.issues_filter.text = "issue".into();
    state.actions_filter.text = "action".into();
    state.artifacts_filter.text = "artifact".into();
    state.releases_filter.text = "release".into();
    state.artifact_results.insert(
        "me/a#1".into(),
        MergeResult {
            ok: false,
            message: "failed".into(),
        },
    );
    state.deleting_artifact = Some("me/a#1".into());
    state.artifact_delete_confirmation = Some("me/a#1".into());
    state.release_results.insert(
        "me/a#2".into(),
        MergeResult {
            ok: false,
            message: "failed".into(),
        },
    );
    state.deleting_release = Some("me/a#2".into());
    state.release_delete_confirmation = Some("me/a#2".into());
    state.reset_token();
    assert_eq!(state.screen, Screen::Connect);
    assert!(state.token.is_empty());
    assert!(state.viewer_login.is_empty());
    assert!(state.repos.is_none());
    assert!(state.pulls.is_none());
    assert!(state.issues.is_none());
    assert!(state.actions.is_none());
    assert!(state.artifacts.is_none());
    assert!(state.releases.is_none());
    assert!(state.wrapped.is_none());
    assert!(state.repos_filter.text.is_empty());
    assert!(state.pulls_filter.text.is_empty());
    assert!(state.issues_filter.text.is_empty());
    assert!(state.actions_filter.text.is_empty());
    assert!(state.artifacts_filter.text.is_empty());
    assert!(state.releases_filter.text.is_empty());
    assert!(state.artifact_results.is_empty());
    assert!(state.deleting_artifact.is_none());
    assert!(state.artifact_delete_confirmation.is_none());
    assert!(state.release_results.is_empty());
    assert!(state.deleting_release.is_none());
    assert!(state.release_delete_confirmation.is_none());
}
