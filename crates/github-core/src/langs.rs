use anyhow::Result;
use serde_json::Value;
use std::collections::HashMap;

const COLORS_JSON: &str = include_str!("../data/colors.json");
const FALLBACK: &str = "#858585";

/// name -> hex color map embedded at build time.
pub fn colors() -> HashMap<String, String> {
    serde_json::from_str::<Value>(COLORS_JSON)
        .ok()
        .and_then(|v| v.as_object().cloned())
        .map(|obj| {
            obj.into_iter()
                .filter_map(|(k, v)| v.as_str().map(|s| (k, s.to_string())))
                .collect()
        })
        .unwrap_or_default()
}

pub fn color_for<'a>(map: &'a HashMap<String, String>, name: &str) -> &'a str {
    map.get(name).map(String::as_str).unwrap_or(FALLBACK)
}

/// Compute percentages from byte counts, sorted desc, summing to 100.
pub fn percentages(bytes: &[(String, u64)]) -> Vec<(String, f64)> {
    let total: u64 = bytes.iter().map(|(_, b)| b).sum();
    if total == 0 {
        return Vec::new();
    }
    let mut out: Vec<(String, f64)> = bytes
        .iter()
        .map(|(n, b)| (n.clone(), *b as f64 / total as f64 * 100.0))
        .collect();
    out.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
    out
}

/// Render a GitHub-style language bar as SVG (width 480).
pub fn render_svg(repo: &str, langs: &[(String, f64)], colors: &HashMap<String, String>) -> String {
    const W: f64 = 480.0;
    const H: f64 = 8.0;
    let mut rects = String::new();
    let mut x = 0.0;
    for (name, pct) in langs {
        let w = pct / 100.0 * W;
        let color = color_for(colors, name);
        rects.push_str(&format!(
            r##"<rect x="{x:.2}" y="0" width="{w:.2}" height="{H}" fill="{color}"/>"##
        ));
        x += w;
    }
    let mut legend = String::new();
    let mut lx = 0.0;
    const COLS: usize = 4;
    for (name, pct) in langs.iter().take(COLS) {
        legend.push_str(&format!(
            r##"<circle cx="{:.1}" cy="26" r="4" fill="{}"/><text x="{:.1}" y="30" font-family="sans-serif" font-size="11" fill="#333">{:.1}% {}</text>"##,
            lx + 4.0,
            color_for(colors, name),
            lx + 12.0,
            pct,
            xml_escape(name),
        ));
        lx += 90.0;
    }
    format!(
        r##"<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="120" viewBox="0 0 {W} 40">
  <title>{repo} languages</title>
  <rect x="0" y="0" width="{W}" height="{H}" rx="4" fill="#e4e4e4"/>
  {rects}
  {legend}
</svg>"##
    )
}

fn xml_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

/// Full pipeline: byte counts -> SVG string.
pub fn bytes_to_svg(repo: &str, bytes: &[(String, u64)]) -> Result<String> {
    let pcts = percentages(bytes);
    if pcts.is_empty() {
        anyhow::bail!("no language data for {repo}");
    }
    Ok(render_svg(repo, &pcts, &colors()))
}
