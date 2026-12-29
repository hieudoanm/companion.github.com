use std::sync::OnceLock;

use serde::Deserialize;

#[derive(Clone, Debug, Deserialize, PartialEq, Eq)]
pub struct FollowingEntry {
    pub username: String,
    pub id: u64,
    pub link: String,
    #[serde(rename = "type")]
    pub kind: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub category: String,
    #[serde(default)]
    pub subcategory: String,
}

static FOLLOWING: OnceLock<Vec<FollowingEntry>> = OnceLock::new();

pub fn following_entries() -> &'static [FollowingEntry] {
    FOLLOWING
        .get_or_init(|| {
            serde_json::from_str(include_str!("data/following.json"))
                .expect("embedded following.json must be valid")
        })
        .as_slice()
}

pub fn following_categories(entries: &[FollowingEntry]) -> Vec<(String, usize)> {
    let mut categories = entries
        .iter()
        .fold(
            std::collections::BTreeMap::<String, usize>::new(),
            |mut map, entry| {
                *map.entry(entry.category.clone()).or_default() += 1;
                map
            },
        )
        .into_iter()
        .collect::<Vec<_>>();
    categories.sort_by(|a, b| b.1.cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    categories
}
