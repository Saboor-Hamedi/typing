use url::Url;

pub const LEVEL_MIN: i64 = 1;
pub const LEVEL_MAX: i64 = 30;
pub const MAX_WPM: f64 = 500.0;
pub const MAX_RAW_WPM: f64 = 600.0;
pub const MAX_DURATION_SECS: f64 = 86_400.0;
pub const MAX_ERRORS: i64 = 100_000;
pub const MAX_STREAK: i64 = 100_000;
pub const MAX_MODE_LIMIT: i64 = 10_000;
pub const MAX_LESSON_ID_LEN: usize = 64;
pub const MAX_SETTING_KEY_LEN: usize = 128;
pub const MAX_SETTING_VALUE_LEN: usize = 16_384;
pub const MAX_GUTENBERG_BOOK_BYTES: usize = 4 * 1024 * 1024;

pub fn validate_finite_range(name: &str, value: f64, min: f64, max: f64) -> Result<f64, String> {
    if !value.is_finite() {
        return Err(format!("Invalid {name}: value must be finite"));
    }
    if value < min || value > max {
        return Err(format!("Invalid {name}: out of range ({min}..={max})"));
    }
    Ok(value)
}

pub fn validate_level(level: i64) -> Result<i64, String> {
    if !(LEVEL_MIN..=LEVEL_MAX).contains(&level) {
        return Err(format!("Invalid level: expected {LEVEL_MIN}..={LEVEL_MAX}"));
    }
    Ok(level)
}

pub fn validate_mode(mode: &str) -> Result<(), String> {
    match mode {
        "time" | "words" | "quote" => Ok(()),
        _ => Err("Invalid mode".to_string()),
    }
}

pub fn validate_difficulty(difficulty: &str) -> Result<(), String> {
    match difficulty {
        "beginner" | "intermediate" | "advanced" | "mixed" | "all" | "easy" | "medium" | "hard" => {
            Ok(())
        }
        _ => Err("Invalid difficulty".to_string()),
    }
}

pub fn validate_lesson_id(id: &str) -> Result<(), String> {
    if id.is_empty() || id.len() > MAX_LESSON_ID_LEN {
        return Err("Invalid lesson id length".to_string());
    }
    if !id
        .chars()
        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
    {
        return Err("Invalid lesson id characters".to_string());
    }
    Ok(())
}

pub fn sanitize_missed_word(raw: &str) -> Option<String> {
    let trimmed = raw
        .trim()
        .trim_matches(|c: char| !c.is_ascii_alphanumeric())
        .to_ascii_lowercase();
    if trimmed.is_empty() || trimmed.len() > 32 {
        return None;
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_lowercase() || matches!(c, '\'' | '-'))
    {
        return None;
    }
    if !trimmed.chars().any(|c| c.is_ascii_lowercase()) {
        return None;
    }
    Some(trimmed)
}

pub fn validate_setting_key(key: &str) -> Result<(), String> {
    if key.is_empty() || key.len() > MAX_SETTING_KEY_LEN {
        return Err("Invalid setting key length".to_string());
    }
    if key == "settings.profileImage" {
        return Err("Setting key is deprecated".to_string());
    }
    if !key
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
    {
        return Err("Invalid setting key characters".to_string());
    }
    Ok(())
}

pub fn validate_setting_value(value: &str) -> Result<(), String> {
    if value.len() > MAX_SETTING_VALUE_LEN {
        return Err("Setting value exceeds maximum allowed size".to_string());
    }
    Ok(())
}

pub fn is_allowed_gutenberg_url(raw: &str) -> bool {
    let Ok(parsed) = Url::parse(raw) else {
        return false;
    };
    if parsed.scheme() != "https" {
        return false;
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return false;
    }
    let Some(host) = parsed.host_str() else {
        return false;
    };
    let host = host.to_ascii_lowercase();
    host == "gutenberg.org"
        || host.ends_with(".gutenberg.org")
        || host == "gutenberg.pglaf.org"
        || host == "gutendex.com"
}

pub fn validate_game_id(id: &str) -> Result<&str, String> {
    let trimmed = id.trim();
    if trimmed.is_empty() || trimmed.len() > 64 {
        return Err("Invalid game_id".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || matches!(c, '-' | '_'))
    {
        return Err("Invalid game_id characters".to_string());
    }
    Ok(trimmed)
}

/// Escapes characters that can break out of an inline JS eval/script context
/// (`<`, `>`, U+2028, U+2029) while preserving valid JSON semantics.
pub fn escape_json_for_inline_script(json: &str) -> String {
    let mut out = String::with_capacity(json.len());
    for ch in json.chars() {
        match ch {
            '<' => out.push_str("\\u003c"),
            '>' => out.push_str("\\u003e"),
            '\u{2028}' => out.push_str("\\u2028"),
            '\u{2029}' => out.push_str("\\u2029"),
            _ => out.push(ch),
        }
    }
    out
}
