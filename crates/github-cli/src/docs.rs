use std::path::PathBuf;

use anyhow::{Context, Result};
use dialoguer::{Confirm, Select};
use github_core::client::Client;
use github_core::templates;

pub(crate) async fn generate(kind_arg: Option<templates::DocKind>) -> Result<()> {
    let client = Client::anonymous()?;
    let kind = match kind_arg {
        Some(k) => k,
        None => {
            let labels: Vec<&str> = templates::DocKind::ALL.iter().map(|k| k.label()).collect();
            let i = Select::new()
                .with_prompt("Generate")
                .items(&labels)
                .default(0)
                .interact()?;
            templates::DocKind::ALL[i]
        }
    };
    let items = templates::list(&client, kind).await?;
    let names: Vec<String> = items.iter().map(|t| t.name.clone()).collect();
    let i = Select::new()
        .with_prompt(kind.label())
        .items(&names)
        .default(0)
        .interact()?;
    let body = templates::content(&client, kind, &items[i]).await?;
    let path = PathBuf::from(kind.target());
    if path.exists()
        && !Confirm::new()
            .with_prompt(format!("{} exists — overwrite?", path.display()))
            .default(false)
            .interact()?
    {
        println!("aborted");
        return Ok(());
    }
    std::fs::write(&path, body).with_context(|| format!("write {}", path.display()))?;
    println!("wrote {} ({})", path.display(), items[i].name);
    Ok(())
}
