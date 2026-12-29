mod figlet;

mod cli;
mod commands;
mod docs;
mod tui;
mod util;

use anyhow::Result;
use clap::Parser;

use crate::cli::{Cli, Command};

#[tokio::main]
async fn main() -> Result<()> {
    eprintln!("{}", figlet::self_banner());
    let cli = Cli::parse();
    match cli.command {
        Command::Dashboard => tui::dashboard().await,
        Command::Repos => commands::repos().await,
        Command::Pulls => commands::pulls().await,
        Command::Merge { repo, number } => commands::merge(repo, number).await,
        Command::Cron { expression, count } => commands::cron(&expression, count),
        Command::Docs { kind } => docs::generate(kind.map(Into::into)).await,
        Command::Languages { repo, out } => commands::languages(repo, out).await,
    }
}
