use std::path::PathBuf;

use clap::{Parser, Subcommand, ValueEnum};
use github_core::templates;

#[derive(Parser)]
#[command(name = "github", version, about = "github.com companion CLI")]
pub(crate) struct Cli {
    #[command(subcommand)]
    pub(crate) command: Command,
}

#[derive(Subcommand)]
pub(crate) enum Command {
    /// Interactive dashboard TUI (repos + PRs with squash-merge)
    Dashboard,
    /// List your repos: stars, forks, issues, PRs, CI
    Repos,
    /// List open PRs across your repos
    Pulls,
    /// Squash-merge a pull request: OWNER/REPO NUMBER
    Merge { repo: String, number: u64 },
    /// Explain a cron expression crontab.guru-style (GitHub Actions conventions)
    Cron {
        /// Five-field POSIX cron expression, e.g. "0 9 * * 1-5"
        expression: String,
        /// Number of upcoming occurrences to print
        #[arg(short, long, default_value = "5")]
        count: usize,
    },
    /// Generate LICENSE / .gitignore / CODE_OF_CONDUCT.md via picker
    Docs {
        /// Skip the kind picker and go straight to this type
        #[arg(long, value_enum)]
        kind: Option<DocKindArg>,
    },
    /// Generate a languages-usage SVG bar for a repo
    Languages {
        /// owner/repo (default: current git repo's GitHub remote)
        repo: Option<String>,
        /// Output path (default: github-languages.svg)
        #[arg(short, long)]
        out: Option<PathBuf>,
    },
}

#[derive(Clone, Copy, ValueEnum)]
pub(crate) enum DocKindArg {
    License,
    Gitignore,
    #[value(name = "code-of-conduct")]
    CodeOfConduct,
}

impl From<DocKindArg> for templates::DocKind {
    fn from(k: DocKindArg) -> Self {
        match k {
            DocKindArg::License => Self::License,
            DocKindArg::Gitignore => Self::Gitignore,
            DocKindArg::CodeOfConduct => Self::CodeOfConduct,
        }
    }
}
