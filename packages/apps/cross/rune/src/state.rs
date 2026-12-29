use std::collections::HashMap;
use std::time::Duration;

use rune::{AppHandle, TextEdit, Tx};

use crate::models::{ActionRun, Artifact, Issue, PullRequest, Release, Repository, WrappedStats};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Screen {
    Connect,
    Main,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ThemeMode {
    System,
    Light,
    Dark,
}

impl ThemeMode {
    /// `RUNE_THEME=light|dark|system` overrides the OS appearance (used by e2e).
    pub fn from_env() -> Self {
        match std::env::var("RUNE_THEME").as_deref() {
            Ok("light") => Self::Light,
            Ok("dark") => Self::Dark,
            _ => Self::System,
        }
    }

    pub fn effective(self, system_dark: bool) -> bool {
        match self {
            Self::System => system_dark,
            Self::Light => false,
            Self::Dark => true,
        }
    }

    pub fn cycle(self) -> Self {
        match self {
            Self::System => Self::Light,
            Self::Light => Self::Dark,
            Self::Dark => Self::System,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Self::System => "Auto",
            Self::Light => "Light",
            Self::Dark => "Dark",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum View {
    Overview,
    Repositories,
    PullRequests,
    Issues,
    Actions,
    Artifacts,
    Releases,
    Cron,
    Wrapped,
    Following,
}

impl View {
    /// `GITHUB_COMPANION_VIEW=overview|repositories|pulls|issues|actions|artifacts|releases|wrapped|following`
    /// deep-links into a tab (used by e2e captures).
    pub fn from_env() -> Option<Self> {
        match std::env::var("GITHUB_COMPANION_VIEW").as_deref() {
            Ok("repositories") => Some(Self::Repositories),
            Ok("pulls") | Ok("pull-requests") => Some(Self::PullRequests),
            Ok("issues") => Some(Self::Issues),
            Ok("actions") => Some(Self::Actions),
            Ok("artifacts") => Some(Self::Artifacts),
            Ok("releases") => Some(Self::Releases),
            Ok("cron") => Some(Self::Cron),
            Ok("wrapped") => Some(Self::Wrapped),
            Ok("following") => Some(Self::Following),
            _ => None,
        }
    }

    pub fn title(self) -> &'static str {
        match self {
            Self::Overview => "Overview",
            Self::Repositories => "Repositories",
            Self::PullRequests => "Pull requests",
            Self::Issues => "Issues",
            Self::Actions => "Actions",
            Self::Artifacts => "Artifacts",
            Self::Releases => "Releases",
            Self::Cron => "Cron schedules",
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
    pub issues: Option<Vec<Issue>>,
    pub issues_loading: bool,
    pub issues_error: String,
    pub issues_request: u64,
    pub issues_total: usize,
    pub issues_page: usize,
    pub issues_cursors: Vec<Option<String>>,
    pub issues_has_next: bool,
    pub issues_end_cursor: Option<String>,
    pub actions: Option<Vec<ActionRun>>,
    pub actions_loading: bool,
    pub actions_error: String,
    pub actions_request: u64,
    pub artifacts: Option<Vec<Artifact>>,
    pub artifacts_loading: bool,
    pub artifacts_error: String,
    pub artifacts_request: u64,
    pub releases: Option<Vec<Release>>,
    pub releases_loading: bool,
    pub releases_error: String,
    pub releases_request: u64,
    pub wrapped: Option<WrappedStats>,
    pub wrapped_loading: bool,
    pub wrapped_error: String,
    pub wrapped_request: u64,
    pub story_index: usize,
    pub cron_input: TextEdit,
    pub repos_filter: TextEdit,
    pub pulls_filter: TextEdit,
    pub issues_filter: TextEdit,
    pub actions_filter: TextEdit,
    pub artifacts_filter: TextEdit,
    pub releases_filter: TextEdit,
    pub following_filter: TextEdit,
    pub merging: Option<String>,
    pub merge_results: HashMap<String, MergeResult>,
    pub closing: Option<String>,
    pub issue_results: HashMap<String, MergeResult>,
    pub deleting_artifact: Option<String>,
    pub artifact_results: HashMap<String, MergeResult>,
    pub artifact_delete_confirmation: Option<String>,
    pub deleting_release: Option<String>,
    pub release_results: HashMap<String, MergeResult>,
    pub release_delete_confirmation: Option<String>,
    pub theme: ThemeMode,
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
            view: View::from_env().unwrap_or(View::Overview),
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
            issues: None,
            issues_loading: false,
            issues_error: String::new(),
            issues_request: 0,
            issues_total: 0,
            issues_page: 0,
            issues_cursors: vec![None],
            issues_has_next: false,
            issues_end_cursor: None,
            actions: None,
            actions_loading: false,
            actions_error: String::new(),
            actions_request: 0,
            artifacts: None,
            artifacts_loading: false,
            artifacts_error: String::new(),
            artifacts_request: 0,
            releases: None,
            releases_loading: false,
            releases_error: String::new(),
            releases_request: 0,
            wrapped: None,
            wrapped_loading: false,
            wrapped_error: String::new(),
            wrapped_request: 0,
            story_index: 0,
            cron_input: TextEdit::new(
                std::env::var("GITHUB_COMPANION_CRON").unwrap_or_else(|_| "0 9 * * 1-5".to_owned()),
            ),
            repos_filter: TextEdit::default(),
            pulls_filter: TextEdit::default(),
            issues_filter: TextEdit::default(),
            actions_filter: TextEdit::default(),
            artifacts_filter: TextEdit::default(),
            releases_filter: TextEdit::default(),
            following_filter: TextEdit::default(),
            merging: None,
            merge_results: HashMap::new(),
            closing: None,
            issue_results: HashMap::new(),
            deleting_artifact: None,
            artifact_results: HashMap::new(),
            artifact_delete_confirmation: None,
            deleting_release: None,
            release_results: HashMap::new(),
            release_delete_confirmation: None,
            theme: ThemeMode::from_env(),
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
            issues: None,
            issues_loading: false,
            issues_error: String::new(),
            issues_request: 0,
            issues_total: 0,
            issues_page: 0,
            issues_cursors: vec![None],
            issues_has_next: false,
            issues_end_cursor: None,
            actions: None,
            actions_loading: false,
            actions_error: String::new(),
            actions_request: 0,
            artifacts: None,
            artifacts_loading: false,
            artifacts_error: String::new(),
            artifacts_request: 0,
            releases: None,
            releases_loading: false,
            releases_error: String::new(),
            releases_request: 0,
            wrapped: None,
            wrapped_loading: false,
            wrapped_error: String::new(),
            wrapped_request: 0,
            story_index: 0,
            cron_input: TextEdit::new(
                std::env::var("GITHUB_COMPANION_CRON").unwrap_or_else(|_| "0 9 * * 1-5".to_owned()),
            ),
            repos_filter: TextEdit::default(),
            pulls_filter: TextEdit::default(),
            issues_filter: TextEdit::default(),
            actions_filter: TextEdit::default(),
            artifacts_filter: TextEdit::default(),
            releases_filter: TextEdit::default(),
            following_filter: TextEdit::default(),
            merging: None,
            merge_results: HashMap::new(),
            closing: None,
            issue_results: HashMap::new(),
            deleting_artifact: None,
            artifact_results: HashMap::new(),
            artifact_delete_confirmation: None,
            deleting_release: None,
            release_results: HashMap::new(),
            release_delete_confirmation: None,
            theme: ThemeMode::from_env(),
        }
    }

    pub fn poll(&mut self, tx: &mut Tx) -> bool {
        if self.validating
            || self.repos_loading
            || self.pulls_loading
            || self.issues_loading
            || self.actions_loading
            || self.artifacts_loading
            || self.releases_loading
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
        self.issues = None;
        self.issues_page = 0;
        self.issues_cursors = vec![None];
        self.issues_has_next = false;
        self.issues_end_cursor = None;
        self.issues_total = 0;
        self.actions = None;
        self.artifacts = None;
        self.releases = None;
        self.wrapped = None;
        self.repos_filter.text.clear();
        self.pulls_filter.text.clear();
        self.issues_filter.text.clear();
        self.actions_filter.text.clear();
        self.artifacts_filter.text.clear();
        self.releases_filter.text.clear();
        self.merge_results.clear();
        self.merging = None;
        self.issue_results.clear();
        self.closing = None;
        self.artifact_results.clear();
        self.deleting_artifact = None;
        self.artifact_delete_confirmation = None;
        self.release_results.clear();
        self.deleting_release = None;
        self.release_delete_confirmation = None;
    }
}
