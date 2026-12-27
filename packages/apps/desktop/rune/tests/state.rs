use github_companion_rune::state::{Screen, State, View};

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
    state.wrapped = Some(Default::default());
    state.repos_filter.text = "repo".into();
    state.pulls_filter.text = "pull".into();
    state.issues_filter.text = "issue".into();
    state.actions_filter.text = "action".into();
    state.reset_token();
    assert_eq!(state.screen, Screen::Connect);
    assert!(state.token.is_empty());
    assert!(state.viewer_login.is_empty());
    assert!(state.repos.is_none());
    assert!(state.pulls.is_none());
    assert!(state.issues.is_none());
    assert!(state.actions.is_none());
    assert!(state.wrapped.is_none());
    assert!(state.repos_filter.text.is_empty());
    assert!(state.pulls_filter.text.is_empty());
    assert!(state.issues_filter.text.is_empty());
    assert!(state.actions_filter.text.is_empty());
}
