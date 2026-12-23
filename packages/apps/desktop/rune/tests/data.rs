use github_companion_rune::data::{following_categories, following_entries};

#[test]
fn embedded_following_data_is_valid() {
    let entries = following_entries();
    assert!(entries.len() > 300);
    assert!(entries.iter().all(|entry| !entry.username.is_empty()));
    assert!(
        entries
            .iter()
            .all(|entry| entry.link.starts_with("https://github.com/"))
    );
    assert!(entries.iter().any(|entry| entry.kind == "Organization"));
    assert!(entries.iter().any(|entry| entry.kind == "User"));
}

#[test]
fn categories_are_counted_and_sorted() {
    let categories = following_categories(following_entries());
    assert!(!categories.is_empty());
    assert!(categories.windows(2).all(|pair| pair[0].1 >= pair[1].1));
    assert_eq!(
        categories.iter().map(|(_, count)| count).sum::<usize>(),
        following_entries().len()
    );
}
