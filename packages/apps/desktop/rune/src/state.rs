use std::collections::HashMap;
use std::time::Duration;

use rune::{AppHandle, TextEdit, Tx};

use crate::models::{ActionRun, PullRequest, Repository, WrappedStats};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Screen {
    Connect,
    Main,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum View {
    Overview,
    Repositories,
    PullRequests,
    Actions,
    Wrapped,
    Following,
}

impl View {
    pub fn title(self) -> &'static str {
        match self {
            Self::Overview => "Overview",
            Self::Repositories => "Repositories",
            Self::PullRequests => "Pull requests",
            Self::Actions => "Actions",
            Self::Wrapped => "GitHub Wrapped",
            Self::Following => "My Following",
        }
    }
}

pub struct State {
    pub screen: Screen,
    pub view: View,
    pub token_input: TextEdit,
    pub token: String,
    pub viewer_login: String,
    pub validating: bool,
    pub connect_error: String,
    pub notice: String,
    pub session_id: u64,
    pub handle: Option<AppHandle<State>>,
    pub repos: Option<Vec<Repository>>,
    pub repos_loading: bool,
    pub repos_error: String,
    pub repos_request: u64,
    pub pulls: Option<Vec<PullRequest>>,
    pub pulls_loading: bool,
    pub pulls_error: String,
    pub pulls_request: u64,
    pub pulls_total: usize,
    pub pulls_page: usize,
    pub pulls_cursors: Vec<Option<String>>,
    pub pulls_has_next: bool,
    pub pulls_end_cursor: Option<String>,
    pub actions: Option<Vec<ActionRun>>,
    pub actions_loading: bool,
    pub actions_error: String,
    pub actions_request: u64,
    pub wrapped: Option<WrappedStats>,
    pub wrapped_loading: bool,
    pub wrapped_error: String,
    pub wrapped_request: u64,
    pub story_index: usize,
    pub following_filter: TextEdit,
    pub merging: Option<String>,
    pub merge_results: HashMap<String, MergeResult>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MergeResult {
    pub ok: bool,
    pub message: String,
}

impl State {
    pub fn new(handle: AppHandle<State>) -> Self {
        let token = std::env::var("GITHUB_TOKEN")
            .or_else(|_| std::env::var("GH_TOKEN"))
            .unwrap_or_default();
        Self {
            screen: Screen::Connect,
            view: View::Overview,
            token_input: TextEdit::new(token),
            token: String::new(),
            viewer_login: String::new(),
            validating: false,
            connect_error: String::new(),
            notice: String::new(),
            session_id: 0,
            handle: Some(handle),
            repos: None,
            repos_loading: false,
            repos_error: String::new(),
            repos_request: 0,
            pulls: None,
            pulls_loading: false,
            pulls_error: String::new(),
            pulls_request: 0,
            pulls_total: 0,
            pulls_page: 0,
            pulls_cursors: vec![None],
            pulls_has_next: false,
            pulls_end_cursor: None,
            actions: None,
            actions_loading: false,
            actions_error: String::new(),
            actions_request: 0,
            wrapped: None,
            wrapped_loading: false,
            wrapped_error: String::new(),
            wrapped_request: 0,
            story_index: 0,
            following_filter: TextEdit::default(),
            merging: None,
            merge_results: HashMap::new(),
        }
    }

    pub fn empty() -> Self {
        Self {
            screen: Screen::Connect,
            view: View::Overview,
            token_input: TextEdit::default(),
            token: String::new(),
            viewer_login: String::new(),
            validating: false,
            connect_error: String::new(),
            notice: String::new(),
            session_id: 0,
            handle: None,
            repos: None,
            repos_loading: false,
            repos_error: String::new(),
            repos_request: 0,
            pulls: None,
            pulls_loading: false,
            pulls_error: String::new(),
            pulls_request: 0,
            pulls_total: 0,
            pulls_page: 0,
            pulls_cursors: vec![None],
            pulls_has_next: false,
            pulls_end_cursor: None,
            actions: None,
            actions_loading: false,
            actions_error: String::new(),
            actions_request: 0,
            wrapped: None,
            wrapped_loading: false,
            wrapped_error: String::new(),
            wrapped_request: 0,
            story_index: 0,
            following_filter: TextEdit::default(),
            merging: None,
            merge_results: HashMap::new(),
        }
    }

    pub fn poll(&mut self, tx: &mut Tx) -> bool {
        if self.validating
            || self.repos_loading
            || self.pulls_loading
            || self.actions_loading
            || self.wrapped_loading
        {
            tx.wake_after(Duration::from_millis(250));
        }
        false
    }

    pub fn token_text(&self) -> String {
        self.token_input.text.trim().to_string()
    }

    pub fn reset_token(&mut self) {
        self.session_id = self.session_id.wrapping_add(1);
        self.screen = Screen::Connect;
        self.token.clear();
        self.viewer_login.clear();
        self.token_input.text.clear();
        self.connect_error.clear();
        self.repos = None;
        self.pulls = None;
        self.pulls_page = 0;
        self.pulls_cursors = vec![None];
        self.pulls_has_next = false;
        self.pulls_end_cursor = None;
        self.pulls_total = 0;
        self.actions = None;
        self.wrapped = None;
        self.merge_results.clear();
        self.merging = None;
    }
}
