use rune::{Color, color::hex};
use rune_kit::{Kit, PaletteFocus, PaletteSeed};

pub const ACCENT: &str = "#0969da";
pub const ACCENT_HOT: &str = "#58a6ff";
pub const DARK_BG: &str = "#0d1117";
pub const DARK_FG: &str = "#e6edf3";
pub const LIGHT_BG: &str = "#f6f8fa";
pub const LIGHT_FG: &str = "#1f2328";

fn color(value: &str, fallback: Color) -> Color {
    hex(value).unwrap_or(fallback)
}

pub fn github_kit(dark: bool) -> Kit {
    let (bg, fg) = if dark {
        (DARK_BG, DARK_FG)
    } else {
        (LIGHT_BG, LIGHT_FG)
    };
    Kit::from_palette_focus(
        PaletteSeed {
            bg: color(bg, Color::BLACK),
            fg: color(fg, Color::WHITE),
            accent: color(ACCENT, Color::WHITE),
        },
        PaletteFocus::Accent,
    )
}

pub fn accent() -> Color {
    color(ACCENT, Color::WHITE)
}

pub fn accent_hot() -> Color {
    color(ACCENT_HOT, Color::WHITE)
}

pub fn info() -> Color {
    color("#58a6ff", Color::WHITE)
}

pub fn success() -> Color {
    color("#3fb950", Color::WHITE)
}

pub fn warning() -> Color {
    color("#d29922", Color::WHITE)
}

pub fn danger() -> Color {
    color("#f85149", Color::WHITE)
}

pub fn violet() -> Color {
    color("#bc8cff", Color::WHITE)
}

pub fn cyan() -> Color {
    color("#39c5cf", Color::WHITE)
}

pub fn with_alpha(mut color: Color, alpha: f32) -> Color {
    color.a = alpha;
    color
}
