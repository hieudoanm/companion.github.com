use anyhow::{Context, Result, bail};
use serde_json::{Value, json};

const API: &str = "https://api.github.com";
const GRAPHQL: &str = "https://api.github.com/graphql";

#[derive(Clone)]
pub struct Client {
    http: reqwest::Client,
    token: String,
}

impl Client {
    /// Unauthenticated client — enough for public template endpoints.
    pub fn anonymous() -> Result<Self> {
        let http = reqwest::Client::builder()
            .user_agent("github-companion-cli")
            .build()
            .context("failed to build HTTP client")?;
        Ok(Self {
            http,
            token: String::new(),
        })
    }

    /// Attach the bearer token only when one is configured.
    fn authed(&self, req: reqwest::RequestBuilder) -> reqwest::RequestBuilder {
        if self.token.is_empty() {
            req
        } else {
            req.bearer_auth(&self.token)
        }
    }

    /// GET an absolute URL and return the body as text (raw.githubusercontent.com etc.).
    pub async fn get_text(&self, url: &str) -> Result<String> {
        let req = self.authed(
            self.http
                .get(url)
                .header("Accept", "application/vnd.github+json")
                .header("X-GitHub-Api-Version", "2022-11-28"),
        );
        let resp = req.send().await.with_context(|| format!("GET {url}"))?;
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            bail!("GET {url} -> {status}");
        }
        Ok(text)
    }

    pub fn new(token: String) -> Result<Self> {
        let http = reqwest::Client::builder()
            .user_agent("github-companion-cli")
            .build()
            .context("failed to build HTTP client")?;
        Ok(Self { http, token })
    }

    pub async fn graphql(&self, query: &str, variables: Value) -> Result<Value> {
        let body = json!({ "query": query, "variables": variables });
        let resp = self
            .authed(self.http.post(GRAPHQL))
            .json(&body)
            .send()
            .await
            .context("graphql request failed")?;
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            bail!("graphql HTTP {status}: {}", truncate(&text));
        }
        let v: Value = serde_json::from_str(&text).context("invalid graphql JSON")?;
        if let Some(errs) = v.get("errors").and_then(Value::as_array)
            && !errs.is_empty()
        {
            bail!(
                "graphql error: {}",
                errs[0]["message"].as_str().unwrap_or("unknown")
            );
        }
        Ok(v["data"].clone())
    }

    pub async fn rest(&self, method: &str, path: &str, body: Option<Value>) -> Result<Value> {
        let url = format!("{API}{path}");
        let mut req = self.authed(
            self.http
                .request(method.parse().unwrap_or(reqwest::Method::GET), &url)
                .header("Accept", "application/vnd.github+json")
                .header("X-GitHub-Api-Version", "2022-11-28"),
        );
        if let Some(b) = body {
            req = req.json(&b);
        }
        let resp = req
            .send()
            .await
            .with_context(|| format!("{method} {path}"))?;
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if status == reqwest::StatusCode::NO_CONTENT {
            return Ok(Value::Null);
        }
        if !status.is_success() {
            bail!("REST {status}: {}", truncate(&text));
        }
        if text.trim().is_empty() {
            return Ok(Value::Null);
        }
        serde_json::from_str(&text).with_context(|| format!("invalid JSON from {path}"))
    }

    /// Current viewer login (for REST search queries).
    pub async fn viewer_login(&self) -> Result<String> {
        let v = self.rest("GET", "/user", None).await?;
        v["login"]
            .as_str()
            .map(str::to_string)
            .context("missing login in /user")
    }
}

fn truncate(s: &str) -> String {
    s.chars().take(300).collect()
}
