use anyhow::{Context, Result};
use serde::Deserialize;

use crate::client::Client;

/// Doc generators backed by GitHub's public template APIs — no local data files.

#[derive(Debug, Clone, Copy)]
pub enum DocKind {
    License,
    Gitignore,
    CodeOfConduct,
}

impl DocKind {
    pub const ALL: [DocKind; 3] = [DocKind::License, DocKind::Gitignore, DocKind::CodeOfConduct];

    pub fn label(&self) -> &'static str {
        match self {
            Self::License => "License",
            Self::Gitignore => ".gitignore",
            Self::CodeOfConduct => "Code of Conduct",
        }
    }

    /// Filename written into the repo.
    pub fn target(&self) -> &'static str {
        match self {
            Self::License => "LICENSE",
            Self::Gitignore => ".gitignore",
            Self::CodeOfConduct => "CODE_OF_CONDUCT.md",
        }
    }
}

/// A selectable template: `key` is what we fetch by, `name` is display text.
#[derive(Debug, Clone)]
pub struct Template {
    pub key: String,
    pub name: String,
}

#[derive(Deserialize)]
struct LicenseItem {
    key: String,
    name: String,
}

/// Code-of-conduct templates embedded at build time (no upstream API exists).
const COC_TEMPLATES: &[(&str, &str, &str)] = &[
    (
        "contributor_covenant",
        "Contributor Covenant",
        include_str!("../data/coc/contributor_covenant.md"),
    ),
    (
        "django",
        "Django Code of Conduct",
        include_str!("../data/coc/django.md"),
    ),
];

/// List selectable templates for `kind`.
pub async fn list(client: &Client, kind: DocKind) -> Result<Vec<Template>> {
    match kind {
        DocKind::License => {
            let items: Vec<LicenseItem> =
                serde_json::from_value(client.rest("GET", "/licenses", None).await?)?;
            Ok(items
                .into_iter()
                .map(|i| Template {
                    key: i.key,
                    name: i.name,
                })
                .collect())
        }
        DocKind::Gitignore => {
            // /gitignore/templates returns a plain array of template names;
            // content lives at raw.githubusercontent.com/github/gitignore.
            let names: Vec<String> =
                serde_json::from_value(client.rest("GET", "/gitignore/templates", None).await?)?;
            Ok(names
                .into_iter()
                .map(|n| Template {
                    key: n.clone(),
                    name: n,
                })
                .collect())
        }
        DocKind::CodeOfConduct => Ok(COC_TEMPLATES
            .iter()
            .map(|(key, name, _)| Template {
                key: (*key).to_string(),
                name: (*name).to_string(),
            })
            .collect()),
    }
}

/// Fetch the template body for `tpl`.
pub async fn content(client: &Client, kind: DocKind, tpl: &Template) -> Result<String> {
    match kind {
        DocKind::License => {
            let v = client
                .rest("GET", &format!("/licenses/{}", tpl.key), None)
                .await?;
            v["body"]
                .as_str()
                .map(str::to_string)
                .context("license response missing body")
        }
        DocKind::Gitignore => {
            let name = tpl.key.replace(' ', "%20");
            client
                .get_text(&format!(
                    "https://raw.githubusercontent.com/github/gitignore/main/{name}.gitignore"
                ))
                .await
        }
        DocKind::CodeOfConduct => COC_TEMPLATES
            .iter()
            .find(|(key, _, _)| *key == tpl.key)
            .map(|(_, _, body)| (*body).to_string())
            .context("unknown code of conduct template"),
    }
}
