mod billing;
mod crypto;
mod validation;

use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::Duration;

use chrono::{NaiveDate, SecondsFormat, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{Manager, State};

use crate::billing::{current_billing_status, BillingStatusSnapshot};
use crate::crypto::{
    decrypt_legacy_v1_progress, random_record_id, LevelAttemptPayload, LevelProgress, LevelVault,
    KEY_VERSION_V2,
};
use crate::validation::{
    escape_json_for_inline_script, is_allowed_gutenberg_url, sanitize_missed_word,
    validate_difficulty, validate_finite_range, validate_game_id, validate_lesson_id,
    validate_level, validate_mode, validate_setting_key, validate_setting_value, LEVEL_MAX,
    LEVEL_MIN, MAX_DURATION_SECS, MAX_ERRORS, MAX_GUTENBERG_BOOK_BYTES, MAX_MODE_LIMIT,
    MAX_RAW_WPM, MAX_STREAK, MAX_WPM,
};

const SCHEMA_VERSION: i64 = 5;
const DEFAULT_PER_METHOD_IMPORT: usize = 500;
const MAX_GUTENBERG_PAGES: usize = 4;
const MAX_GUTENBERG_CATALOG_PAGES: usize = 20;
const MAX_GUTENBERG_BOOKS: usize = 24;
const GUTENBERG_PAGE_SETTING_KEY: &str = "gutenberg_sync_page";

struct AppState {
    db: Mutex<Connection>,
    vault: LevelVault,
    data_dir: PathBuf,
    syncing_gutenberg: AtomicBool,
}

struct SyncFlagGuard<'a>(&'a AtomicBool);

impl<'a> Drop for SyncFlagGuard<'a> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::SeqCst);
    }
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct ResultRecord {
    id: i64,
    wpm: f64,
    raw_wpm: f64,
    accuracy: f64,
    consistency: f64,
    max_streak: i64,
    mode: String,
    mode_limit: i64,
    errors: i64,
    duration: f64,
    created_at: String,
    is_personal_best: bool,
}

#[derive(Debug, Deserialize)]
struct NewResult {
    wpm: f64,
    raw_wpm: f64,
    accuracy: f64,
    #[serde(default)]
    consistency: f64,
    #[serde(default)]
    max_streak: i64,
    mode: String,
    mode_limit: i64,
    errors: i64,
    duration: f64,
}

#[derive(Debug, Serialize)]
struct Stats {
    total_tests: i64,
    avg_wpm: f64,
    best_wpm: f64,
    avg_accuracy: f64,
    avg_consistency: f64,
    total_seconds: f64,
    total_words: i64,
    current_streak: i64,
    longest_streak: i64,
    today_tests: i64,
}

#[derive(Debug, Serialize)]
struct LevelRecord {
    level: i64,
    image_name: String,
    best_wpm: f64,
    best_accuracy: f64,
    attempts: i64,
    completed_at: Option<String>,
    tampered: bool,
}

#[derive(Debug, Serialize)]
struct LibraryCounts {
    time: i64,
    words: i64,
    quotes: i64,
}

#[derive(Debug, Serialize)]
struct QuoteImport {
    imported: i64,
    total: i64,
    time_imported: i64,
    words_imported: i64,
    quotes_imported: i64,
    time_total: i64,
    words_total: i64,
    quotes_total: i64,
    updated: bool,
}

#[derive(Debug, Serialize)]
struct HistoryPage {
    results: Vec<ResultRecord>,
    has_more: bool,
}

#[derive(Debug, Deserialize)]
struct KeyStatDelta {
    key: String,
    hits: i64,
    misses: i64,
}

#[derive(Debug, Serialize)]
struct KeyStatRecord {
    key: String,
    hits: i64,
    misses: i64,
    accuracy: f64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct LessonProgressRecord {
    lesson_id: String,
    best_wpm: f64,
    best_accuracy: f64,
    best_consistency: f64,
    attempts: i64,
    completed_at: Option<String>,
    updated_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct MissedWordRecord {
    word: String,
    misses: i64,
    last_missed_at: String,
}

#[derive(Debug, Deserialize)]
struct GutendexPage {
    results: Vec<GutendexBook>,
}

#[derive(Debug, Deserialize)]
struct GutendexBook {
    formats: HashMap<String, String>,
}

fn level_target(level: i64) -> (f64, f64) {
    if level <= 10 {
        (
            10.0 + (level - 1) as f64 * 2.0,
            90.0 + ((level - 1) / 2) as f64,
        )
    } else if level <= 20 {
        (30.0 + (level - 11) as f64 * 3.0, 95.0)
    } else {
        (60.0 + (level - 21) as f64 * 3.0, 97.0)
    }
}

fn map_quote_difficulty(difficulty: &str) -> Option<&'static str> {
    match difficulty {
        "easy" | "beginner" => Some("easy"),
        "medium" | "intermediate" => Some("medium"),
        "hard" | "advanced" => Some("hard"),
        _ => None,
    }
}

fn map_word_difficulty(difficulty: &str) -> Option<&'static str> {
    match difficulty {
        "beginner" | "easy" => Some("beginner"),
        "intermediate" | "medium" => Some("intermediate"),
        "advanced" | "hard" => Some("advanced"),
        _ => None,
    }
}

fn pick_plain_text_url(formats: &HashMap<String, String>) -> Option<String> {
    const PREFERRED: [&str; 4] = [
        "text/plain; charset=utf-8",
        "text/plain; charset=us-ascii",
        "text/plain; charset=iso-8859-1",
        "text/plain",
    ];
    for key in PREFERRED {
        if let Some(url) = formats.get(key) {
            if is_allowed_gutenberg_url(url) {
                return Some(url.clone());
            }
        }
    }
    formats
        .iter()
        .find(|(key, url)| key.starts_with("text/plain") && is_allowed_gutenberg_url(url))
        .map(|(_, url)| url.clone())
}

fn quote_length_matches(text: &str, length: &str) -> bool {
    let word_count = text.split_whitespace().count();
    match length {
        "short" => (7..=16).contains(&word_count),
        "long" => (17..=70).contains(&word_count),
        _ => false,
    }
}

fn read_quote_candidates(
    conn: &Connection,
    difficulty: Option<&str>,
) -> Result<Vec<String>, String> {
    let mut quotes = Vec::new();
    if let Some(bucket) = difficulty {
        let mut stmt = conn
            .prepare("SELECT text FROM quotes WHERE difficulty = ?1 ORDER BY RANDOM()")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![bucket], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            quotes.push(row.map_err(|e| e.to_string())?);
        }
    } else {
        let mut stmt = conn
            .prepare("SELECT text FROM quotes ORDER BY RANDOM()")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            quotes.push(row.map_err(|e| e.to_string())?);
        }
    }
    Ok(quotes)
}

fn normalize_quote(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut last_space = false;
    for ch in raw.chars() {
        let mapped = match ch {
            '\u{00a0}' | '\t' | '\n' | '\r' => ' ',
            '\u{2018}' | '\u{2019}' | '\u{02bc}' => '\'',
            '\u{201c}' | '\u{201d}' => '"',
            '\u{2013}' | '\u{2014}' => '-',
            '\u{2026}' => '.',
            c if c.is_control() => ' ',
            c => c,
        };
        if mapped == ' ' {
            if !last_space && !out.is_empty() {
                out.push(' ');
            }
            last_space = true;
        } else {
            out.push(mapped);
            last_space = false;
        }
    }
    out.trim().to_string()
}

fn is_quote_candidate(text: &str) -> bool {
    let length = text.chars().count();
    if !(45..=320).contains(&length) || !text.is_ascii() {
        return false;
    }

    let words: Vec<&str> = text.split_whitespace().collect();
    if words.len() < 7 || words.len() > 70 {
        return false;
    }
    if !text.ends_with('.') && !text.ends_with('!') && !text.ends_with('?') {
        return false;
    }

    let lowered = text.to_ascii_lowercase();
    if lowered.contains("gutenberg")
        || lowered.contains("chapter")
        || lowered.contains("contents")
        || lowered.contains("illustration")
        || lowered.contains("transcriber")
        || lowered.contains("http")
        || lowered.contains("www.")
        || lowered.contains("end of the project")
        || lowered.contains("start of the project")
    {
        return false;
    }
    if text.contains('_')
        || text.contains('*')
        || text.contains('[')
        || text.contains(']')
        || text.contains('{')
        || text.contains('}')
        || text.contains('\\')
        || text.contains('|')
        || text.contains('~')
        || text.contains('^')
        || text.contains("  ")
    {
        return false;
    }
    if text.chars().filter(|c| c.is_ascii_digit()).count() > 3 {
        return false;
    }

    let letters: Vec<char> = text.chars().filter(|c| c.is_ascii_alphabetic()).collect();
    if letters.is_empty() {
        return false;
    }
    if letters.iter().filter(|c| c.is_ascii_uppercase()).count() * 2 > letters.len() {
        return false;
    }

    let Some(first_alpha) = text.chars().find(|c| c.is_ascii_alphabetic()) else {
        return false;
    };
    first_alpha.is_ascii_uppercase() || first_alpha.is_ascii_lowercase()
}

fn strip_to_clean_lowercase_words(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut last_space = true;
    for ch in raw.chars() {
        let mapped = match ch {
            'a'..='z' => Some(ch),
            'A'..='Z' => Some(ch.to_ascii_lowercase()),
            '\u{2018}' | '\u{2019}' | '\u{02bc}' | '\'' => Some('\''),
            _ => None,
        };
        match mapped {
            Some(c) => {
                out.push(c);
                last_space = false;
            }
            None => {
                if !last_space {
                    out.push(' ');
                    last_space = true;
                }
            }
        }
    }
    out.split_whitespace()
        .map(|w| w.trim_matches('\''))
        .filter(|w| !w.is_empty() && w.chars().all(|c| c.is_ascii_lowercase() || c == '\''))
        .collect::<Vec<_>>()
        .join(" ")
}

fn clean_quote_text(raw: &str) -> Option<String> {
    let normalized = normalize_quote(raw);
    is_quote_candidate(&normalized).then(|| normalized.to_ascii_lowercase())
}

fn clean_time_passage(raw: &str) -> Option<String> {
    let cleaned = strip_to_clean_lowercase_words(raw);
    let words: Vec<&str> = cleaned.split_whitespace().collect();
    if words.len() < 12 || words.len() > 80 {
        return None;
    }
    let lowered = cleaned.as_str();
    if lowered.contains("gutenberg")
        || lowered.contains("chapter")
        || lowered.contains("contents")
        || lowered.contains("illustration")
        || lowered.contains("transcriber")
    {
        return None;
    }
    Some(cleaned)
}

fn clean_single_word(raw: &str) -> Option<String> {
    let trimmed = raw.trim().to_ascii_lowercase();
    if trimmed.len() < 2 || trimmed.len() > 14 {
        return None;
    }
    if !trimmed.chars().all(|c| c.is_ascii_lowercase()) {
        return None;
    }
    Some(trimmed)
}

fn classify_word_difficulty(word: &str) -> &'static str {
    let len = word.len();
    if len <= 4 {
        "beginner"
    } else if len <= 7 {
        "intermediate"
    } else {
        "advanced"
    }
}

fn classify_quote(text: &str) -> &'static str {
    let words: Vec<&str> = text.split_whitespace().collect();
    let average =
        words.iter().map(|w| w.chars().count()).sum::<usize>() as f64 / words.len().max(1) as f64;
    let score = average + words.len() as f64 / 30.0;
    if score < 5.8 {
        "easy"
    } else if score < 6.8 {
        "medium"
    } else {
        "hard"
    }
}

fn classify_time_difficulty(text: &str) -> &'static str {
    match classify_quote(text) {
        "easy" => "beginner",
        "medium" => "intermediate",
        _ => "advanced",
    }
}

fn is_noise_line(line: &str) -> bool {
    let lowered = line.to_ascii_lowercase();
    lowered.starts_with("chapter")
        || lowered.starts_with("contents")
        || lowered.starts_with("book ")
        || lowered.starts_with("part ")
        || lowered.starts_with("volume ")
        || lowered.contains("project gutenberg")
        || lowered.contains("transcriber")
        || lowered.contains("[illustration]")
        || lowered.starts_with("***")
}

fn split_quote_sentences(text: &str) -> Vec<String> {
    let mut sentences = Vec::new();
    let mut current = String::new();
    for ch in text.chars() {
        current.push(ch);
        if matches!(ch, '.' | '!' | '?') {
            let candidate = normalize_quote(&current);
            if candidate.chars().any(|c| c.is_ascii_alphanumeric()) {
                sentences.push(candidate);
            }
            current.clear();
        } else if current.len() > 600 {
            current.clear();
        }
    }
    let tail = normalize_quote(&current);
    if tail.chars().any(|c| c.is_ascii_alphanumeric()) {
        sentences.push(tail);
    }
    sentences
}

fn push_quote(candidate: &str, quotes: &mut Vec<String>, seen: &mut HashSet<String>) -> bool {
    let Some(text) = clean_quote_text(candidate) else {
        return false;
    };
    if seen.insert(text.clone()) {
        quotes.push(text);
        true
    } else {
        false
    }
}

fn strip_gutenberg_wrappers(text: &str) -> String {
    let normalized = text.replace("\r\n", "\n").replace('\r', "\n");
    let mut body = normalized.as_str();
    if let Some(start) = body.find("*** START OF THE PROJECT GUTENBERG EBOOK") {
        if let Some(newline) = body[start..].find('\n') {
            body = &body[start + newline + 1..];
        }
    }
    if let Some(end) = body.find("*** END OF THE PROJECT GUTENBERG EBOOK") {
        body = &body[..end];
    }
    body.to_string()
}

fn extract_paragraphs(body: &str) -> Vec<String> {
    let mut paragraphs = Vec::new();
    let mut current = Vec::new();
    for line in body.lines() {
        let line = line.trim();
        if line.is_empty() {
            if !current.is_empty() {
                paragraphs.push(current.join(" "));
                current.clear();
            }
            continue;
        }
        if is_noise_line(line) {
            continue;
        }
        current.push(line.to_string());
    }
    if !current.is_empty() {
        paragraphs.push(current.join(" "));
    }
    paragraphs
}

fn extract_quotes(text: &str, max: usize) -> Vec<String> {
    if max == 0 {
        return Vec::new();
    }
    let body = strip_gutenberg_wrappers(text);
    let paragraphs = extract_paragraphs(&body);

    let mut quotes = Vec::new();
    let mut seen = HashSet::new();

    'outer: for paragraph in paragraphs {
        if push_quote(&paragraph, &mut quotes, &mut seen) {
            if quotes.len() >= max {
                break;
            }
            continue;
        }

        let mut chunk = String::new();
        for sentence in split_quote_sentences(&paragraph) {
            if chunk.is_empty() {
                chunk = sentence;
            } else if chunk.len() + 1 + sentence.len() <= 320 {
                chunk.push(' ');
                chunk.push_str(&sentence);
            } else {
                if push_quote(&chunk, &mut quotes, &mut seen) && quotes.len() >= max {
                    break 'outer;
                }
                chunk = sentence;
            }

            if chunk.len() >= 180 {
                if push_quote(&chunk, &mut quotes, &mut seen) && quotes.len() >= max {
                    break 'outer;
                }
                chunk.clear();
            }
        }
        if push_quote(&chunk, &mut quotes, &mut seen) && quotes.len() >= max {
            break;
        }
    }

    quotes
}

fn extract_time_passages(text: &str, max: usize, seen: &mut HashSet<String>) -> Vec<String> {
    if max == 0 {
        return Vec::new();
    }
    let body = strip_gutenberg_wrappers(text);
    let paragraphs = extract_paragraphs(&body);
    let mut passages = Vec::new();

    for paragraph in paragraphs {
        if passages.len() >= max {
            break;
        }
        let cleaned = strip_to_clean_lowercase_words(&paragraph);
        let words: Vec<&str> = cleaned.split_whitespace().collect();
        if words.len() < 12 {
            continue;
        }
        for chunk in words.chunks(32) {
            if passages.len() >= max {
                break;
            }
            if chunk.len() < 12 {
                continue;
            }
            let joined = chunk.join(" ");
            if let Some(valid) = clean_time_passage(&joined) {
                if seen.insert(valid.clone()) {
                    passages.push(valid);
                }
            }
        }
    }

    passages
}

fn extract_clean_words(text: &str, max: usize, seen: &mut HashSet<String>) -> Vec<String> {
    if max == 0 {
        return Vec::new();
    }
    let body = strip_gutenberg_wrappers(text);
    let paragraphs = extract_paragraphs(&body);
    let mut words = Vec::new();

    'outer: for paragraph in paragraphs {
        for raw_token in paragraph.split(|c: char| !c.is_ascii_alphabetic()) {
            if let Some(word) = clean_single_word(raw_token) {
                if seen.insert(word.clone()) {
                    words.push(word);
                    if words.len() >= max {
                        break 'outer;
                    }
                }
            }
        }
    }

    words
}

fn collect_strings(value: &Value, out: &mut Vec<String>) {
    match value {
        Value::Array(items) => {
            for item in items {
                collect_strings(item, out);
            }
        }
        Value::Object(map) => {
            for item in map.values() {
                collect_strings(item, out);
            }
        }
        Value::String(s) => {
            let trimmed = s.trim();
            if !trimmed.is_empty() {
                out.push(trimmed.to_string());
            }
        }
        _ => {}
    }
}

fn insert_seed_words(conn: &Connection) -> rusqlite::Result<()> {
    let data: Value =
        serde_json::from_str(include_str!("../resources/words.json")).unwrap_or(Value::Null);

    let mut lists = [Vec::new(), Vec::new(), Vec::new()];
    collect_strings(&data["beginner"], &mut lists[0]);
    collect_strings(&data["intermediate"], &mut lists[1]);
    collect_strings(&data["advanced"], &mut lists[2]);

    let mut insert_word = conn
        .prepare("INSERT OR IGNORE INTO words (word, difficulty, source) VALUES (?1, ?2, 'seed')")?;
    for (difficulty, list) in [
        ("beginner", &lists[0]),
        ("intermediate", &lists[1]),
        ("advanced", &lists[2]),
    ] {
        for raw in list {
            if let Some(word) = clean_single_word(raw) {
                insert_word.execute(params![word, difficulty])?;
            }
        }
    }
    Ok(())
}

fn seed_words(conn: &Connection) -> rusqlite::Result<()> {
    let tx = conn.unchecked_transaction()?;
    insert_seed_words(&tx)?;
    tx.commit()
}

fn insert_seed_quotes_and_time(conn: &Connection) -> rusqlite::Result<()> {
    let data: Value =
        serde_json::from_str(include_str!("../../src/data/texts.json")).unwrap_or(Value::Null);

    let mut insert_quote = conn
        .prepare("INSERT OR IGNORE INTO quotes (text, difficulty, source) VALUES (?1, ?2, 'seed')")?;
    let mut insert_time = conn.prepare(
        "INSERT OR IGNORE INTO time_texts (text, difficulty, source) VALUES (?1, ?2, 'seed')",
    )?;

    for (difficulty, time_diff, key) in [
        ("easy", "beginner", "easy"),
        ("medium", "intermediate", "medium"),
        ("hard", "advanced", "hard"),
    ] {
        let Some(items) = data[key].as_array() else {
            continue;
        };
        for item in items {
            let Some(raw) = item.as_str() else {
                continue;
            };
            if let Some(text) = clean_quote_text(raw) {
                insert_quote.execute(params![text, difficulty])?;
                if clean_time_passage(&text).is_some() {
                    insert_time.execute(params![text, time_diff])?;
                }
            }
        }
    }
    Ok(())
}

fn seed_quotes(conn: &Connection) -> rusqlite::Result<()> {
    let tx = conn.unchecked_transaction()?;
    insert_seed_quotes_and_time(&tx)?;
    tx.commit()
}

fn normalize_existing_libraries_to_lowercase(conn: &Connection) -> rusqlite::Result<()> {
    let quote_rows = {
        let mut stmt = conn.prepare("SELECT id, text, difficulty FROM quotes")?;
        let mapped = stmt.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })?;
        mapped.collect::<rusqlite::Result<Vec<_>>>()?
    };

    let word_rows = {
        let mut stmt = conn.prepare("SELECT id, word, difficulty FROM words")?;
        let mapped = stmt.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
            ))
        })?;
        mapped.collect::<rusqlite::Result<Vec<_>>>()?
    };

    let tx = conn.unchecked_transaction()?;
    tx.execute("DELETE FROM quotes", [])?;
    {
        let mut ins_q =
            tx.prepare("INSERT OR IGNORE INTO quotes (text, difficulty) VALUES (?1, ?2)")?;
        let mut ins_t =
            tx.prepare("INSERT OR IGNORE INTO time_texts (text, difficulty) VALUES (?1, ?2)")?;
        for (_, raw, diff) in quote_rows {
            if let Some(cleaned) = clean_quote_text(&raw) {
                ins_q.execute(params![cleaned, diff])?;
                if clean_time_passage(&cleaned).is_some() {
                    ins_t.execute(params![cleaned, classify_time_difficulty(&cleaned)])?;
                }
            }
        }
    }

    tx.execute("DELETE FROM words", [])?;
    {
        let mut ins_w =
            tx.prepare("INSERT OR IGNORE INTO words (word, difficulty) VALUES (?1, ?2)")?;
        for (_, raw, diff) in word_rows {
            if let Some(cleaned) = clean_single_word(&raw) {
                ins_w.execute(params![cleaned, diff])?;
            }
        }
    }
    tx.commit()
}

fn table_columns(conn: &Connection, table: &str) -> rusqlite::Result<HashSet<String>> {
    let mut stmt = conn.prepare(&format!("PRAGMA table_info({table})"))?;
    let rows = stmt.query_map([], |row| row.get::<_, String>(1))?;
    let mut cols = HashSet::new();
    for row in rows {
        cols.insert(row?);
    }
    Ok(cols)
}

fn to_sql_err(err: impl std::fmt::Display) -> rusqlite::Error {
    rusqlite::Error::ToSqlConversionFailure(Box::new(std::io::Error::new(
        std::io::ErrorKind::InvalidData,
        err.to_string(),
    )))
}

fn create_v2_level_tables(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS levels (
            level INTEGER PRIMARY KEY CHECK (level BETWEEN 1 AND 30),
            image_name TEXT NOT NULL,
            progress BLOB NOT NULL,
            nonce BLOB NOT NULL,
            key_version INTEGER NOT NULL DEFAULT 2
         );

         CREATE TABLE IF NOT EXISTS level_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            level INTEGER NOT NULL REFERENCES levels(level) ON DELETE CASCADE,
            record_id BLOB NOT NULL,
            payload BLOB NOT NULL,
            nonce BLOB NOT NULL,
            key_version INTEGER NOT NULL DEFAULT 2
         );

         CREATE INDEX IF NOT EXISTS idx_level_attempts_level
            ON level_attempts(level, id DESC);",
    )
}

fn seed_missing_v2_levels(conn: &Connection, vault: &LevelVault) -> rusqlite::Result<()> {
    let tx = conn.unchecked_transaction()?;
    for level in LEVEL_MIN..=LEVEL_MAX {
        let exists: bool = tx
            .query_row(
                "SELECT 1 FROM levels WHERE level = ?1",
                params![level],
                |_| Ok(true),
            )
            .optional()?
            .unwrap_or(false);
        if !exists {
            let (ciphertext, nonce) = vault
                .encrypt_level_progress(level, &LevelProgress::default())
                .map_err(to_sql_err)?;
            tx.execute(
                "INSERT INTO levels (level, image_name, progress, nonce, key_version)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    level,
                    format!("level-{level}.webp"),
                    ciphertext,
                    nonce,
                    KEY_VERSION_V2
                ],
            )?;
        }
    }
    tx.commit()
}

fn migrate_to_v2(conn: &Connection, vault: &LevelVault) -> rusqlite::Result<()> {
    let level_cols = table_columns(conn, "levels")?;
    let attempt_cols = table_columns(conn, "level_attempts")?;

    let mut migrated_levels: HashMap<i64, LevelProgress> = HashMap::new();
    let has_legacy_levels = !level_cols.is_empty();

    if has_legacy_levels {
        let has_blob = level_cols.contains("progress") && level_cols.contains("nonce");
        let has_plain = level_cols.contains("best_wpm")
            && level_cols.contains("best_accuracy")
            && level_cols.contains("attempts")
            && level_cols.contains("completed_at");

        if has_blob && has_plain {
            let mut stmt = conn.prepare(
                "SELECT level, best_wpm, best_accuracy, attempts, completed_at, progress, nonce
                 FROM levels WHERE level BETWEEN 1 AND 30",
            )?;
            let rows = stmt.query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, f64>(1)?,
                    row.get::<_, f64>(2)?,
                    row.get::<_, i64>(3)?,
                    row.get::<_, Option<String>>(4)?,
                    row.get::<_, Option<Vec<u8>>>(5)?,
                    row.get::<_, Option<Vec<u8>>>(6)?,
                ))
            })?;
            for row in rows {
                let (level, best_wpm, best_accuracy, attempts, completed_at, ct, nonce) = row?;
                let progress = match (ct, nonce) {
                    (Some(ciphertext), Some(nonce_bytes)) => {
                        if let Ok(v2) =
                            vault.decrypt_level_progress(level, &ciphertext, &nonce_bytes)
                        {
                            v2
                        } else if let Ok(v1) = decrypt_legacy_v1_progress(&ciphertext, &nonce_bytes)
                        {
                            v1
                        } else {
                            LevelProgress {
                                best_wpm: if best_wpm.is_finite() {
                                    best_wpm.clamp(0.0, MAX_WPM)
                                } else {
                                    0.0
                                },
                                best_accuracy: if best_accuracy.is_finite() {
                                    best_accuracy.clamp(0.0, 100.0)
                                } else {
                                    0.0
                                },
                                attempts: attempts.max(0),
                                completed_at,
                            }
                        }
                    }
                    _ => LevelProgress {
                        best_wpm: if best_wpm.is_finite() {
                            best_wpm.clamp(0.0, MAX_WPM)
                        } else {
                            0.0
                        },
                        best_accuracy: if best_accuracy.is_finite() {
                            best_accuracy.clamp(0.0, 100.0)
                        } else {
                            0.0
                        },
                        attempts: attempts.max(0),
                        completed_at,
                    },
                };
                migrated_levels.insert(level, progress);
            }
        } else if has_plain {
            let mut stmt = conn.prepare(
                "SELECT level, best_wpm, best_accuracy, attempts, completed_at
                 FROM levels WHERE level BETWEEN 1 AND 30",
            )?;
            let rows = stmt.query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, f64>(1)?,
                    row.get::<_, f64>(2)?,
                    row.get::<_, i64>(3)?,
                    row.get::<_, Option<String>>(4)?,
                ))
            })?;
            for row in rows {
                let (level, best_wpm, best_accuracy, attempts, completed_at) = row?;
                migrated_levels.insert(
                    level,
                    LevelProgress {
                        best_wpm: if best_wpm.is_finite() {
                            best_wpm.clamp(0.0, MAX_WPM)
                        } else {
                            0.0
                        },
                        best_accuracy: if best_accuracy.is_finite() {
                            best_accuracy.clamp(0.0, 100.0)
                        } else {
                            0.0
                        },
                        attempts: attempts.max(0),
                        completed_at,
                    },
                );
            }
        }
    }

    let mut migrated_attempts: Vec<(i64, LevelAttemptPayload)> = Vec::new();
    let has_legacy_attempts = attempt_cols.contains("wpm") && attempt_cols.contains("passed");
    if has_legacy_attempts {
        let mut stmt = conn.prepare(
            "SELECT level, wpm, accuracy, passed, created_at
             FROM level_attempts
             WHERE level BETWEEN 1 AND 30
             ORDER BY id ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, f64>(1)?,
                row.get::<_, f64>(2)?,
                row.get::<_, i64>(3)?,
                row.get::<_, String>(4)?,
            ))
        })?;
        for row in rows {
            let (level, wpm, accuracy, passed, created_at) = row?;
            migrated_attempts.push((
                level,
                LevelAttemptPayload {
                    wpm: if wpm.is_finite() {
                        wpm.clamp(0.0, MAX_WPM)
                    } else {
                        0.0
                    },
                    accuracy: if accuracy.is_finite() {
                        accuracy.clamp(0.0, 100.0)
                    } else {
                        0.0
                    },
                    passed: passed != 0,
                    created_at,
                },
            ));
        }
    }

    conn.execute_batch("PRAGMA foreign_keys = OFF;")?;
    let migration_result = (|| -> rusqlite::Result<()> {
        let tx = conn.unchecked_transaction()?;

        tx.execute_batch(
            "DROP TABLE IF EXISTS level_attempts_v2;
             DROP TABLE IF EXISTS levels_v2;

             CREATE TABLE levels_v2 (
                level INTEGER PRIMARY KEY CHECK (level BETWEEN 1 AND 30),
                image_name TEXT NOT NULL,
                progress BLOB NOT NULL,
                nonce BLOB NOT NULL,
                key_version INTEGER NOT NULL DEFAULT 2
             );

             CREATE TABLE level_attempts_v2 (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                level INTEGER NOT NULL REFERENCES levels(level) ON DELETE CASCADE,
                record_id BLOB NOT NULL,
                payload BLOB NOT NULL,
                nonce BLOB NOT NULL,
                key_version INTEGER NOT NULL DEFAULT 2
             );",
        )?;

        for level in LEVEL_MIN..=LEVEL_MAX {
            let progress = migrated_levels.remove(&level).unwrap_or_default();
            let (ciphertext, nonce) = vault
                .encrypt_level_progress(level, &progress)
                .map_err(to_sql_err)?;
            tx.execute(
                "INSERT INTO levels_v2 (level, image_name, progress, nonce, key_version)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    level,
                    format!("level-{level}.webp"),
                    ciphertext,
                    nonce,
                    KEY_VERSION_V2
                ],
            )?;
        }

        for (level, payload) in &migrated_attempts {
            let record_id = random_record_id().map_err(to_sql_err)?;
            let (ciphertext, nonce) = vault
                .encrypt_level_attempt(*level, &record_id, payload)
                .map_err(to_sql_err)?;
            tx.execute(
                "INSERT INTO level_attempts_v2 (level, record_id, payload, nonce, key_version)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![
                    level,
                    record_id.as_slice(),
                    ciphertext,
                    nonce,
                    KEY_VERSION_V2
                ],
            )?;
        }

        tx.execute_batch(
            "DROP TABLE IF EXISTS level_attempts;
             DROP TABLE IF EXISTS levels;
             ALTER TABLE levels_v2 RENAME TO levels;
             ALTER TABLE level_attempts_v2 RENAME TO level_attempts;
             CREATE INDEX IF NOT EXISTS idx_level_attempts_level
                ON level_attempts(level, id DESC);
             DELETE FROM settings WHERE key = 'settings.profileImage';",
        )?;

        tx.pragma_update(None, "user_version", 2)?;
        tx.commit()
    })();

    conn.execute_batch("PRAGMA foreign_keys = ON;")?;
    migration_result?;
    Ok(())
}

fn init_db(conn: &Connection, vault: &LevelVault) -> rusqlite::Result<()> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 5000;
         PRAGMA temp_store = MEMORY;
         PRAGMA foreign_keys = ON;",
    )?;

    let integrity: String = conn.query_row("PRAGMA quick_check(1)", [], |row| row.get(0))?;
    if integrity != "ok" {
        return Err(to_sql_err(format!("SQLite integrity check failed: {integrity}")));
    }

    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS words (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            word TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            source TEXT NOT NULL DEFAULT 'seed',
            UNIQUE(word, difficulty)
         );
         CREATE INDEX IF NOT EXISTS idx_words_difficulty ON words(difficulty);

         CREATE TABLE IF NOT EXISTS quotes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL UNIQUE,
            difficulty TEXT NOT NULL,
            source TEXT NOT NULL DEFAULT 'seed'
         );
         CREATE INDEX IF NOT EXISTS idx_quotes_difficulty ON quotes(difficulty);

         CREATE TABLE IF NOT EXISTS time_texts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL UNIQUE,
            difficulty TEXT NOT NULL,
            source TEXT NOT NULL DEFAULT 'seed'
         );
         CREATE INDEX IF NOT EXISTS idx_time_texts_difficulty ON time_texts(difficulty);

         CREATE TABLE IF NOT EXISTS results (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            wpm REAL NOT NULL,
            raw_wpm REAL NOT NULL,
            accuracy REAL NOT NULL,
            consistency REAL NOT NULL DEFAULT 0,
            max_streak INTEGER NOT NULL DEFAULT 0,
            mode TEXT NOT NULL,
            mode_limit INTEGER NOT NULL DEFAULT 0,
            errors INTEGER NOT NULL DEFAULT 0,
            duration REAL NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_results_created ON results(created_at DESC);

         CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
         );

         CREATE TABLE IF NOT EXISTS key_stats (
            key TEXT PRIMARY KEY CHECK (length(key) = 1),
            hits INTEGER NOT NULL DEFAULT 0,
            misses INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
         );

         CREATE TABLE IF NOT EXISTS lesson_progress (
            lesson_id TEXT PRIMARY KEY,
            best_wpm REAL NOT NULL DEFAULT 0,
            best_accuracy REAL NOT NULL DEFAULT 0,
            best_consistency REAL NOT NULL DEFAULT 0,
            attempts INTEGER NOT NULL DEFAULT 0,
            completed_at TEXT,
            updated_at TEXT NOT NULL
         );

         CREATE TABLE IF NOT EXISTS missed_words (
            word TEXT PRIMARY KEY,
            misses INTEGER NOT NULL DEFAULT 0,
            last_missed_at TEXT NOT NULL
         );
         CREATE INDEX IF NOT EXISTS idx_missed_words_rank
            ON missed_words(misses DESC, last_missed_at DESC);

         CREATE TABLE IF NOT EXISTS daily_activity (
            day TEXT PRIMARY KEY,
            tests INTEGER NOT NULL DEFAULT 0,
            seconds REAL NOT NULL DEFAULT 0,
            best_wpm REAL NOT NULL DEFAULT 0
         );

         CREATE TABLE IF NOT EXISTS game_scores (
            game_id TEXT PRIMARY KEY,
            best_score INTEGER NOT NULL DEFAULT 0,
            best_wpm REAL NOT NULL DEFAULT 0,
            best_combo INTEGER NOT NULL DEFAULT 0,
            best_words INTEGER NOT NULL DEFAULT 0,
            plays INTEGER NOT NULL DEFAULT 0,
            is_favorite INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
         );",
    )?;

    // Idempotent schema migration for existing SQLite databases created before is_favorite
    let _ = conn.execute(
        "ALTER TABLE game_scores ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0",
        [],
    );

    let user_version: i64 = conn.query_row("PRAGMA user_version", [], |row| row.get(0))?;
    if user_version < 2 {
        migrate_to_v2(conn, vault)?;
    } else {
        create_v2_level_tables(conn)?;
        seed_missing_v2_levels(conn, vault)?;
    }

    if user_version < 3 {
        normalize_existing_libraries_to_lowercase(conn)?;
    }

    let word_cols = table_columns(conn, "words")?;
    if !word_cols.contains("source") {
        conn.execute(
            "ALTER TABLE words ADD COLUMN source TEXT NOT NULL DEFAULT 'seed'",
            [],
        )?;
    }
    let quote_cols = table_columns(conn, "quotes")?;
    if !quote_cols.contains("source") {
        conn.execute(
            "ALTER TABLE quotes ADD COLUMN source TEXT NOT NULL DEFAULT 'seed'",
            [],
        )?;
    }
    let time_cols = table_columns(conn, "time_texts")?;
    if !time_cols.contains("source") {
        conn.execute(
            "ALTER TABLE time_texts ADD COLUMN source TEXT NOT NULL DEFAULT 'seed'",
            [],
        )?;
    }

    let result_cols = table_columns(conn, "results")?;
    if !result_cols.contains("consistency") {
        conn.execute(
            "ALTER TABLE results ADD COLUMN consistency REAL NOT NULL DEFAULT 0",
            [],
        )?;
    }
    if !result_cols.contains("max_streak") {
        conn.execute(
            "ALTER TABLE results ADD COLUMN max_streak INTEGER NOT NULL DEFAULT 0",
            [],
        )?;
    }

    if user_version < SCHEMA_VERSION {
        // Backfill daily_activity from any pre-existing results so streaks carry over seamlessly
        conn.execute(
            "INSERT OR IGNORE INTO daily_activity (day, tests, seconds, best_wpm)
             SELECT substr(created_at, 1, 10) AS day,
                    COUNT(*) AS tests,
                    COALESCE(SUM(duration), 0) AS seconds,
                    COALESCE(MAX(wpm), 0) AS best_wpm
             FROM results
             WHERE length(created_at) >= 10
             GROUP BY substr(created_at, 1, 10)",
            [],
        )?;
        conn.pragma_update(None, "user_version", SCHEMA_VERSION)?;
    }

    let word_count: i64 = conn.query_row("SELECT COUNT(*) FROM words", [], |row| row.get(0))?;
    if word_count == 0 {
        seed_words(conn)?;
    }

    let quote_count: i64 = conn.query_row("SELECT COUNT(*) FROM quotes", [], |row| row.get(0))?;
    let time_count: i64 =
        conn.query_row("SELECT COUNT(*) FROM time_texts", [], |row| row.get(0))?;
    if quote_count < 200 || time_count == 0 {
        seed_quotes(conn)?;
    }

    Ok(())
}

fn read_library_counts(conn: &Connection) -> Result<LibraryCounts, String> {
    let time: i64 = conn
        .query_row("SELECT COUNT(*) FROM time_texts", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    let words: i64 = conn
        .query_row("SELECT COUNT(*) FROM words", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    let quotes: i64 = conn
        .query_row("SELECT COUNT(*) FROM quotes", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    Ok(LibraryCounts {
        time,
        words,
        quotes,
    })
}

#[tauri::command]
fn get_words(
    state: State<'_, AppState>,
    difficulty: String,
    count: i64,
) -> Result<Vec<String>, String> {
    validate_difficulty(&difficulty)?;
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let count = count.clamp(1, 2000);

    let mut words = Vec::new();
    if let Some(bucket) = map_word_difficulty(&difficulty) {
        let mut stmt = conn
            .prepare("SELECT word FROM words WHERE difficulty = ?1 ORDER BY RANDOM() LIMIT ?2")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![bucket, count], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            words.push(row.map_err(|e| e.to_string())?.to_ascii_lowercase());
        }
    } else {
        let mut stmt = conn
            .prepare("SELECT word FROM words ORDER BY RANDOM() LIMIT ?1")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![count], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            words.push(row.map_err(|e| e.to_string())?.to_ascii_lowercase());
        }
    }

    if words.is_empty() {
        words = [
            "the", "quick", "brown", "fox", "jumps", "over", "lazy", "dog", "typing", "rhythm",
        ]
        .iter()
        .map(|s| s.to_string())
        .collect();
    }

    Ok(words)
}

#[tauri::command]
fn get_time_words(
    state: State<'_, AppState>,
    difficulty: String,
    count: i64,
) -> Result<Vec<String>, String> {
    validate_difficulty(&difficulty)?;
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let target = count.clamp(10, 2000) as usize;
    let passage_limit = ((target / 18) + 6).min(120) as i64;

    let mut collected: Vec<String> = Vec::with_capacity(target);
    if let Some(bucket) = map_word_difficulty(&difficulty) {
        let mut stmt = conn
            .prepare(
                "SELECT text FROM time_texts WHERE difficulty = ?1 ORDER BY RANDOM() LIMIT ?2",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![bucket, passage_limit], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            let text = row.map_err(|e| e.to_string())?;
            for word in text.split_whitespace() {
                collected.push(word.to_ascii_lowercase());
                if collected.len() >= target {
                    return Ok(collected);
                }
            }
        }
    } else {
        let mut stmt = conn
            .prepare("SELECT text FROM time_texts ORDER BY RANDOM() LIMIT ?1")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![passage_limit], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            let text = row.map_err(|e| e.to_string())?;
            for word in text.split_whitespace() {
                collected.push(word.to_ascii_lowercase());
                if collected.len() >= target {
                    return Ok(collected);
                }
            }
        }
    }

    if collected.len() < target {
        let remaining = (target - collected.len()) as i64;
        let mut stmt = conn
            .prepare("SELECT word FROM words ORDER BY RANDOM() LIMIT ?1")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![remaining], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            collected.push(row.map_err(|e| e.to_string())?.to_ascii_lowercase());
        }
    }

    if collected.is_empty() {
        collected = [
            "the", "quick", "brown", "fox", "jumps", "over", "lazy", "dog", "typing", "rhythm",
        ]
        .iter()
        .map(|s| s.to_string())
        .collect();
    }

    Ok(collected)
}

#[tauri::command]
fn get_quote(
    state: State<'_, AppState>,
    difficulty: String,
    quote_length: Option<String>,
) -> Result<String, String> {
    validate_difficulty(&difficulty)?;
    let quote_length = quote_length.as_deref().unwrap_or("short");
    if !matches!(quote_length, "short" | "long") {
        return Err("Invalid quote length".to_string());
    }

    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mapped = map_quote_difficulty(&difficulty);
    let mut candidates = read_quote_candidates(&conn, mapped)?;
    let mut quote = candidates
        .iter()
        .find(|text| quote_length_matches(text, quote_length))
        .cloned();

    if quote.is_none() && mapped.is_some() {
        candidates = read_quote_candidates(&conn, None)?;
        quote = candidates
            .iter()
            .find(|text| quote_length_matches(text, quote_length))
            .cloned();
    }

    let fallback = if quote_length == "short" {
        "practice makes progress. type with rhythm, breathe, and let the words flow."
    } else {
        "a steady practice routine makes difficult skills feel familiar. begin with patience, keep your eyes on the words, and let a calm rhythm guide each movement until the whole passage flows naturally."
    };
    Ok(quote.unwrap_or_else(|| fallback.to_string()).to_ascii_lowercase())
}

#[tauri::command]
fn get_quote_count(state: State<'_, AppState>) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.query_row("SELECT COUNT(*) FROM quotes", [], |row| row.get(0))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn get_library_counts(state: State<'_, AppState>) -> Result<LibraryCounts, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    read_library_counts(&conn)
}

async fn read_bounded_text(mut response: reqwest::Response, max_bytes: usize) -> Option<String> {
    if let Some(len) = response.content_length() {
        if len as usize > max_bytes {
            return None;
        }
    }
    let mut bytes = Vec::new();
    while let Ok(Some(chunk)) = response.chunk().await {
        if bytes.len().saturating_add(chunk.len()) > max_bytes {
            return None;
        }
        bytes.extend_from_slice(&chunk);
    }
    Some(String::from_utf8_lossy(&bytes).into_owned())
}

fn read_gutenberg_start_page(conn: &Connection) -> usize {
    conn.query_row(
        "SELECT value FROM settings WHERE key = ?1",
        params![GUTENBERG_PAGE_SETTING_KEY],
        |row| row.get::<_, String>(0),
    )
    .optional()
    .ok()
    .flatten()
    .and_then(|raw| raw.trim().parse::<usize>().ok())
    .map(|page| page.clamp(1, MAX_GUTENBERG_CATALOG_PAGES))
    .unwrap_or(1)
}

fn apply_gutenberg_sync(
    conn: &Connection,
    collected_quotes: &[String],
    collected_time: &[String],
    collected_words: &[String],
    next_page: usize,
) -> Result<QuoteImport, String> {
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;

    let prev_gutenberg_quotes: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM quotes WHERE source = 'gutenberg'",
            [],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;
    let prev_gutenberg_time: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM time_texts WHERE source = 'gutenberg'",
            [],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;
    let prev_gutenberg_words: i64 = tx
        .query_row(
            "SELECT COUNT(*) FROM words WHERE source = 'gutenberg'",
            [],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    let had_tagged_gutenberg =
        prev_gutenberg_quotes > 0 || prev_gutenberg_time > 0 || prev_gutenberg_words > 0;

    // Detect legacy v1-v4 databases that had untagged Gutenberg rows imported before `source` existed
    let total_quotes_before: i64 = tx
        .query_row("SELECT COUNT(*) FROM quotes", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;
    let had_legacy_gutenberg = !had_tagged_gutenberg && total_quotes_before > 350;

    let updated = had_tagged_gutenberg || had_legacy_gutenberg;

    if had_tagged_gutenberg {
        tx.execute("DELETE FROM quotes WHERE source = 'gutenberg'", [])
            .map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM time_texts WHERE source = 'gutenberg'", [])
            .map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM words WHERE source = 'gutenberg'", [])
            .map_err(|e| e.to_string())?;
    } else if had_legacy_gutenberg {
        tx.execute("DELETE FROM quotes", [])
            .map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM time_texts", [])
            .map_err(|e| e.to_string())?;
        tx.execute("DELETE FROM words", [])
            .map_err(|e| e.to_string())?;
        insert_seed_quotes_and_time(&tx).map_err(|e| e.to_string())?;
        insert_seed_words(&tx).map_err(|e| e.to_string())?;
    }

    let mut quotes_imported = 0i64;
    for quote in collected_quotes {
        quotes_imported += tx
            .execute(
                "INSERT INTO quotes (text, difficulty, source) VALUES (?1, ?2, 'gutenberg')
                 ON CONFLICT(text) DO UPDATE SET difficulty = excluded.difficulty",
                params![quote, classify_quote(quote)],
            )
            .map_err(|e| e.to_string())? as i64;
    }

    let mut time_imported = 0i64;
    for passage in collected_time {
        time_imported += tx
            .execute(
                "INSERT INTO time_texts (text, difficulty, source) VALUES (?1, ?2, 'gutenberg')
                 ON CONFLICT(text) DO UPDATE SET difficulty = excluded.difficulty",
                params![passage, classify_time_difficulty(passage)],
            )
            .map_err(|e| e.to_string())? as i64;
    }

    let mut words_imported = 0i64;
    for word in collected_words {
        words_imported += tx
            .execute(
                "INSERT OR IGNORE INTO words (word, difficulty, source) VALUES (?1, ?2, 'gutenberg')",
                params![word, classify_word_difficulty(word)],
            )
            .map_err(|e| e.to_string())? as i64;
    }

    let clamped_next_page = next_page.clamp(1, MAX_GUTENBERG_CATALOG_PAGES);
    tx.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![GUTENBERG_PAGE_SETTING_KEY, clamped_next_page.to_string()],
    )
    .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;
    let counts = read_library_counts(conn)?;

    Ok(QuoteImport {
        imported: quotes_imported + time_imported + words_imported,
        total: counts.quotes + counts.time + counts.words,
        time_imported,
        words_imported,
        quotes_imported,
        time_total: counts.time,
        words_total: counts.words,
        quotes_total: counts.quotes,
        updated,
    })
}

#[tauri::command]
async fn import_gutenberg_quotes(
    state: State<'_, AppState>,
    count: Option<i64>,
) -> Result<QuoteImport, String> {
    if state
        .syncing_gutenberg
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("Project Gutenberg sync is already in progress.".into());
    }
    let _guard = SyncFlagGuard(&state.syncing_gutenberg);

    let target = count
        .unwrap_or(DEFAULT_PER_METHOD_IMPORT as i64)
        .clamp(50, 500) as usize;

    let start_page = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        read_gutenberg_start_page(&conn)
    };

    let redirect_policy = reqwest::redirect::Policy::custom(|attempt| {
        if attempt.previous().len() >= 3 {
            attempt.error("Too many redirects")
        } else if !is_allowed_gutenberg_url(attempt.url().as_str()) {
            attempt.error("Blocked redirect to untrusted host")
        } else {
            attempt.follow()
        }
    });

    let client = reqwest::Client::builder()
        .user_agent("TypingZone/2.0")
        .timeout(Duration::from_secs(30))
        .redirect(redirect_policy)
        .build()
        .map_err(|e| e.to_string())?;

    let mut collected_quotes: Vec<String> = Vec::with_capacity(target);
    let mut seen_quotes: HashSet<String> = HashSet::new();

    let mut collected_time: Vec<String> = Vec::with_capacity(target);
    let mut seen_time: HashSet<String> = HashSet::new();

    let mut collected_words: Vec<String> = Vec::with_capacity(target);
    let mut seen_words: HashSet<String> = HashSet::new();

    let mut fetched_books = 0usize;
    let mut last_page_used = start_page;

    'pages: for offset in 0..MAX_GUTENBERG_PAGES {
        if collected_quotes.len() >= target
            && collected_time.len() >= target
            && collected_words.len() >= target
        {
            break;
        }

        let page_num = ((start_page - 1 + offset) % MAX_GUTENBERG_CATALOG_PAGES) + 1;
        last_page_used = page_num;

        let catalog_url = format!(
            "https://gutendex.com/books/?languages=en&mime_type=text%2Fplain&sort=popular&page={page_num}"
        );
        let page: GutendexPage = match client.get(&catalog_url).send().await {
            Ok(resp) => match resp.error_for_status() {
                Ok(ok) => match ok.json().await {
                    Ok(parsed) => parsed,
                    Err(_) if offset > 0 => break,
                    Err(e) => return Err(e.to_string()),
                },
                Err(_) if offset > 0 => break,
                Err(e) => return Err(e.to_string()),
            },
            Err(_) if offset > 0 => break,
            Err(e) => return Err(format!("Could not reach Project Gutenberg: {e}")),
        };

        for book in &page.results {
            if fetched_books >= MAX_GUTENBERG_BOOKS
                || (collected_quotes.len() >= target
                    && collected_time.len() >= target
                    && collected_words.len() >= target)
            {
                break 'pages;
            }
            let Some(url) = pick_plain_text_url(&book.formats) else {
                continue;
            };
            fetched_books += 1;

            let Ok(response) = client.get(&url).send().await else {
                continue;
            };
            if !response.status().is_success() {
                continue;
            }
            let Some(text) = read_bounded_text(response, MAX_GUTENBERG_BOOK_BYTES).await else {
                continue;
            };

            if collected_quotes.len() < target {
                let need = target - collected_quotes.len();
                for quote in extract_quotes(&text, need) {
                    if seen_quotes.insert(quote.clone()) {
                        collected_quotes.push(quote);
                        if collected_quotes.len() >= target {
                            break;
                        }
                    }
                }
            }

            if collected_time.len() < target {
                let need = target - collected_time.len();
                let batch = extract_time_passages(&text, need, &mut seen_time);
                collected_time.extend(batch);
            }

            if collected_words.len() < target {
                let need = target - collected_words.len();
                let batch = extract_clean_words(&text, need, &mut seen_words);
                collected_words.extend(batch);
            }
        }
    }

    if collected_quotes.is_empty() && collected_time.is_empty() && collected_words.is_empty() {
        return Err("Project Gutenberg returned no clean passages. Try again later.".into());
    }

    let next_page = (last_page_used % MAX_GUTENBERG_CATALOG_PAGES) + 1;
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    apply_gutenberg_sync(
        &conn,
        &collected_quotes,
        &collected_time,
        &collected_words,
        next_page,
    )
}

#[tauri::command]
fn reset_quote_library(state: State<'_, AppState>) -> Result<LibraryCounts, String> {
    if state
        .syncing_gutenberg
        .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
        .is_err()
    {
        return Err("Cannot reset library while Project Gutenberg sync is running.".into());
    }
    let _guard = SyncFlagGuard(&state.syncing_gutenberg);

    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    tx.execute("DELETE FROM quotes", [])
        .map_err(|e| e.to_string())?;
    tx.execute("DELETE FROM time_texts", [])
        .map_err(|e| e.to_string())?;
    tx.execute("DELETE FROM words", [])
        .map_err(|e| e.to_string())?;
    tx.execute(
        "DELETE FROM settings WHERE key = ?1",
        params![GUTENBERG_PAGE_SETTING_KEY],
    )
    .map_err(|e| e.to_string())?;
    insert_seed_quotes_and_time(&tx).map_err(|e| e.to_string())?;
    insert_seed_words(&tx).map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())?;
    read_library_counts(&conn)
}

fn compute_streaks(days: &[String], today: NaiveDate) -> (i64, i64) {
    let mut parsed: Vec<NaiveDate> = days
        .iter()
        .filter_map(|raw| NaiveDate::parse_from_str(raw, "%Y-%m-%d").ok())
        .collect();
    if parsed.is_empty() {
        return (0, 0);
    }
    parsed.sort_unstable();
    parsed.dedup();

    let mut longest: i64 = 1;
    let mut run: i64 = 1;
    for pair in parsed.windows(2) {
        if pair[0].succ_opt() == Some(pair[1]) {
            run += 1;
            if run > longest {
                longest = run;
            }
        } else {
            run = 1;
        }
    }

    let day_set: HashSet<NaiveDate> = parsed.into_iter().collect();
    let start_cursor = if day_set.contains(&today) {
        Some(today)
    } else {
        match today.pred_opt() {
            Some(yesterday) if day_set.contains(&yesterday) => Some(yesterday),
            _ => None,
        }
    };

    let mut current: i64 = 0;
    let mut cursor = start_cursor;
    while let Some(day) = cursor {
        if day_set.contains(&day) {
            current += 1;
            cursor = day.pred_opt();
        } else {
            break;
        }
    }

    (current, longest)
}

fn insert_result_record(conn: &Connection, result: NewResult) -> Result<ResultRecord, String> {
    validate_mode(&result.mode)?;
    let wpm = validate_finite_range("wpm", result.wpm, 0.0, MAX_WPM)?;
    let raw_wpm = validate_finite_range("raw_wpm", result.raw_wpm, 0.0, MAX_RAW_WPM)?;
    let accuracy = validate_finite_range("accuracy", result.accuracy, 0.0, 100.0)?;
    let consistency = validate_finite_range("consistency", result.consistency, 0.0, 100.0)?;
    let duration = validate_finite_range("duration", result.duration, 0.0, MAX_DURATION_SECS)?;
    let mode_limit = result.mode_limit.clamp(0, MAX_MODE_LIMIT);
    let errors = result.errors.clamp(0, MAX_ERRORS);
    let max_streak = result.max_streak.clamp(0, MAX_STREAK);

    let now = Utc::now();
    let created_at = now.to_rfc3339_opts(SecondsFormat::Millis, true);
    let day = now.format("%Y-%m-%d").to_string();

    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    let (prev_count, prev_best): (i64, f64) = tx
        .query_row(
            "SELECT COUNT(*), COALESCE(MAX(wpm), 0) FROM results",
            [],
            |row| Ok((row.get(0)?, row.get(1)?)),
        )
        .map_err(|e| e.to_string())?;
    let is_personal_best = wpm > 0.0 && (prev_count == 0 || wpm > prev_best);

    tx.execute(
        "INSERT INTO results (wpm, raw_wpm, accuracy, consistency, max_streak, mode, mode_limit, errors, duration, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            wpm,
            raw_wpm,
            accuracy,
            consistency,
            max_streak,
            result.mode,
            mode_limit,
            errors,
            duration,
            created_at
        ],
    )
    .map_err(|e| e.to_string())?;
    let id = tx.last_insert_rowid();

    tx.execute(
        "INSERT INTO daily_activity (day, tests, seconds, best_wpm)
         VALUES (?1, 1, ?2, ?3)
         ON CONFLICT(day) DO UPDATE SET
            tests = tests + 1,
            seconds = seconds + excluded.seconds,
            best_wpm = MAX(best_wpm, excluded.best_wpm)",
        params![day, duration, wpm],
    )
    .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;

    Ok(ResultRecord {
        id,
        wpm,
        raw_wpm,
        accuracy,
        consistency,
        max_streak,
        mode: result.mode,
        mode_limit,
        errors,
        duration,
        created_at,
        is_personal_best,
    })
}

fn read_stats_snapshot(conn: &Connection, today: NaiveDate) -> Result<Stats, String> {
    let (total_tests, avg_wpm, best_wpm, avg_accuracy, avg_consistency, total_seconds, total_words) =
        conn.query_row(
            "SELECT COUNT(*),
                    COALESCE(AVG(wpm), 0),
                    COALESCE(MAX(wpm), 0),
                    COALESCE(AVG(accuracy), 0),
                    COALESCE(AVG(CASE WHEN consistency > 0 THEN consistency END), 0),
                    COALESCE(SUM(duration), 0),
                    COALESCE(SUM(wpm * duration / 60.0), 0)
             FROM results",
            [],
            |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, f64>(1)?,
                    row.get::<_, f64>(2)?,
                    row.get::<_, f64>(3)?,
                    row.get::<_, f64>(4)?,
                    row.get::<_, f64>(5)?,
                    row.get::<_, f64>(6)?.round() as i64,
                ))
            },
        )
        .map_err(|e| e.to_string())?;

    let mut day_stmt = conn
        .prepare("SELECT day FROM daily_activity WHERE tests > 0")
        .map_err(|e| e.to_string())?;
    let day_rows = day_stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;
    let mut days = Vec::new();
    for row in day_rows {
        days.push(row.map_err(|e| e.to_string())?);
    }
    let (current_streak, longest_streak) = compute_streaks(&days, today);

    let today_key = today.format("%Y-%m-%d").to_string();
    let today_tests: i64 = conn
        .query_row(
            "SELECT COALESCE(tests, 0) FROM daily_activity WHERE day = ?1",
            params![today_key],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())?
        .unwrap_or(0);

    Ok(Stats {
        total_tests,
        avg_wpm,
        best_wpm,
        avg_accuracy,
        avg_consistency,
        total_seconds,
        total_words,
        current_streak,
        longest_streak,
        today_tests,
    })
}

#[tauri::command]
fn save_result(state: State<'_, AppState>, result: NewResult) -> Result<ResultRecord, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    insert_result_record(&conn, result)
}

#[tauri::command]
fn get_history(state: State<'_, AppState>, limit: i64) -> Result<Vec<ResultRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let limit = limit.clamp(1, 1000);
    let mut stmt = conn
        .prepare(
            "SELECT id, wpm, raw_wpm, accuracy, consistency, max_streak, mode, mode_limit, errors, duration, created_at
             FROM results ORDER BY id DESC LIMIT ?1",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![limit], |row| {
            Ok(ResultRecord {
                id: row.get(0)?,
                wpm: row.get(1)?,
                raw_wpm: row.get(2)?,
                accuracy: row.get(3)?,
                consistency: row.get(4)?,
                max_streak: row.get(5)?,
                mode: row.get(6)?,
                mode_limit: row.get(7)?,
                errors: row.get(8)?,
                duration: row.get(9)?,
                created_at: row.get(10)?,
                is_personal_best: false,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut results = Vec::new();
    for row in rows {
        results.push(row.map_err(|e| e.to_string())?);
    }
    Ok(results)
}

#[tauri::command]
fn get_history_page(
    state: State<'_, AppState>,
    before_id: Option<i64>,
    limit: i64,
) -> Result<HistoryPage, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let limit = limit.clamp(1, 200);
    let fetch = limit + 1;
    let mut stmt = conn
        .prepare(
            "SELECT id, wpm, raw_wpm, accuracy, consistency, max_streak, mode, mode_limit, errors, duration, created_at
             FROM results
             WHERE (?1 IS NULL OR id < ?1)
             ORDER BY id DESC
             LIMIT ?2",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![before_id, fetch], |row| {
            Ok(ResultRecord {
                id: row.get(0)?,
                wpm: row.get(1)?,
                raw_wpm: row.get(2)?,
                accuracy: row.get(3)?,
                consistency: row.get(4)?,
                max_streak: row.get(5)?,
                mode: row.get(6)?,
                mode_limit: row.get(7)?,
                errors: row.get(8)?,
                duration: row.get(9)?,
                created_at: row.get(10)?,
                is_personal_best: false,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut results = Vec::new();
    for row in rows {
        results.push(row.map_err(|e| e.to_string())?);
    }
    let has_more = results.len() > limit as usize;
    results.truncate(limit as usize);
    Ok(HistoryPage { results, has_more })
}

#[tauri::command]
fn delete_result(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM results WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn clear_history(state: State<'_, AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    tx.execute("DELETE FROM results", [])
        .map_err(|e| e.to_string())?;
    tx.execute("DELETE FROM daily_activity", [])
        .map_err(|e| e.to_string())?;
    tx.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_stats(state: State<'_, AppState>) -> Result<Stats, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    read_stats_snapshot(&conn, Utc::now().date_naive())
}

fn read_levels_with_vault(conn: &Connection, vault: &LevelVault) -> Result<Vec<LevelRecord>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT level, image_name, progress, nonce
             FROM levels ORDER BY level",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, Vec<u8>>(2)?,
                row.get::<_, Vec<u8>>(3)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    let mut levels = Vec::with_capacity(LEVEL_MAX as usize);
    for row in rows {
        let (level, image_name, progress, nonce) = row.map_err(|e| e.to_string())?;
        match vault.decrypt_level_progress(level, &progress, &nonce) {
            Ok(state) => levels.push(LevelRecord {
                level,
                image_name,
                best_wpm: state.best_wpm,
                best_accuracy: state.best_accuracy,
                attempts: state.attempts,
                completed_at: state.completed_at,
                tampered: false,
            }),
            Err(_) => levels.push(LevelRecord {
                level,
                image_name,
                best_wpm: 0.0,
                best_accuracy: 0.0,
                attempts: 0,
                completed_at: None,
                tampered: true,
            }),
        }
    }
    Ok(levels)
}

fn record_level_attempt_with_vault(
    conn: &Connection,
    vault: &LevelVault,
    level: i64,
    wpm: f64,
    accuracy: f64,
) -> Result<LevelRecord, String> {
    let level = validate_level(level)?;
    let wpm = validate_finite_range("wpm", wpm, 0.0, MAX_WPM)?;
    let accuracy = validate_finite_range("accuracy", accuracy, 0.0, 100.0)?;
    let created_at = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;

    if level > LEVEL_MIN {
        let prev_level = level - 1;
        let previous = tx
            .query_row(
                "SELECT progress, nonce FROM levels WHERE level = ?1",
                params![prev_level],
                |row| Ok((row.get::<_, Vec<u8>>(0)?, row.get::<_, Vec<u8>>(1)?)),
            )
            .optional()
            .map_err(|e| e.to_string())?
            .ok_or_else(|| "Previous level not found".to_string())?;

        let prev_state = vault
            .decrypt_level_progress(prev_level, &previous.0, &previous.1)
            .map_err(|_| format!("Level {prev_level} integrity check failed"))?;

        let (prev_target_wpm, prev_target_acc) = level_target(prev_level);
        let prev_completed = prev_state.completed_at.is_some()
            && prev_state.best_wpm >= prev_target_wpm
            && prev_state.best_accuracy >= prev_target_acc;

        if !prev_completed {
            return Err("Level locked".to_string());
        }
    }

    let (target_wpm, target_accuracy) = level_target(level);
    let passed = wpm >= target_wpm && accuracy >= target_accuracy;

    let current = tx
        .query_row(
            "SELECT image_name, progress, nonce FROM levels WHERE level = ?1",
            params![level],
            |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, Vec<u8>>(1)?,
                    row.get::<_, Vec<u8>>(2)?,
                ))
            },
        )
        .optional()
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Level not found".to_string())?;

    let (image_name, ciphertext, nonce) = current;
    let state = vault
        .decrypt_level_progress(level, &ciphertext, &nonce)
        .map_err(|_| format!("Level {level} integrity check failed"))?;

    let next = LevelProgress {
        best_wpm: state.best_wpm.max(wpm),
        best_accuracy: state.best_accuracy.max(accuracy),
        attempts: state.attempts.saturating_add(1),
        completed_at: state.completed_at.or_else(|| {
            if passed {
                Some(created_at.clone())
            } else {
                None
            }
        }),
    };

    let (next_progress, next_nonce) = vault
        .encrypt_level_progress(level, &next)
        .map_err(|e| e.to_string())?;

    tx.execute(
        "UPDATE levels
         SET progress = ?2, nonce = ?3, key_version = ?4
         WHERE level = ?1",
        params![level, next_progress, next_nonce, KEY_VERSION_V2],
    )
    .map_err(|e| e.to_string())?;

    let record_id = random_record_id().map_err(|e| e.to_string())?;
    let attempt_payload = LevelAttemptPayload {
        wpm,
        accuracy,
        passed,
        created_at,
    };
    let (attempt_ct, attempt_nonce) = vault
        .encrypt_level_attempt(level, &record_id, &attempt_payload)
        .map_err(|e| e.to_string())?;

    tx.execute(
        "INSERT INTO level_attempts (level, record_id, payload, nonce, key_version)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![
            level,
            record_id.as_slice(),
            attempt_ct,
            attempt_nonce,
            KEY_VERSION_V2
        ],
    )
    .map_err(|e| e.to_string())?;

    tx.commit().map_err(|e| e.to_string())?;

    Ok(LevelRecord {
        level,
        image_name,
        best_wpm: next.best_wpm,
        best_accuracy: next.best_accuracy,
        attempts: next.attempts,
        completed_at: next.completed_at,
        tampered: false,
    })
}

#[tauri::command]
fn get_levels(state: State<'_, AppState>) -> Result<Vec<LevelRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    read_levels_with_vault(&conn, &state.vault)
}

#[tauri::command]
fn save_level_attempt(
    state: State<'_, AppState>,
    level: i64,
    wpm: f64,
    accuracy: f64,
) -> Result<LevelRecord, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    record_level_attempt_with_vault(&conn, &state.vault, level, wpm, accuracy)
}

fn is_trackable_key(ch: char) -> bool {
    ch.is_ascii_lowercase()
        || ch.is_ascii_digit()
        || matches!(ch, '\'' | '-' | '.' | ',' | ';' | ':' | '!' | '?')
}

fn upsert_key_stats(conn: &Connection, entries: &[KeyStatDelta]) -> Result<(), String> {
    let now = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    {
        let mut stmt = tx
            .prepare(
                "INSERT INTO key_stats (key, hits, misses, updated_at)
                 VALUES (?1, ?2, ?3, ?4)
                 ON CONFLICT(key) DO UPDATE SET
                    hits = hits + excluded.hits,
                    misses = misses + excluded.misses,
                    updated_at = excluded.updated_at",
            )
            .map_err(|e| e.to_string())?;

        for entry in entries.iter().take(64) {
            let mut chars = entry.key.chars();
            let Some(ch) = chars.next() else {
                continue;
            };
            if chars.next().is_some() {
                continue;
            }
            let normalized = ch.to_ascii_lowercase();
            if !is_trackable_key(normalized) {
                continue;
            }
            let hits = entry.hits.clamp(0, 5000);
            let misses = entry.misses.clamp(0, 5000);
            if hits == 0 && misses == 0 {
                continue;
            }
            stmt.execute(params![normalized.to_string(), hits, misses, now])
                .map_err(|e| e.to_string())?;
        }
    }
    tx.commit().map_err(|e| e.to_string())
}

fn read_key_stats(conn: &Connection) -> Result<Vec<KeyStatRecord>, String> {
    let mut stmt = conn
        .prepare("SELECT key, hits, misses FROM key_stats WHERE (hits + misses) > 0")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            let key: String = row.get(0)?;
            let hits: i64 = row.get(1)?;
            let misses: i64 = row.get(2)?;
            let total = (hits + misses).max(1) as f64;
            let accuracy = ((hits as f64 / total) * 1000.0).round() / 10.0;
            Ok(KeyStatRecord {
                key,
                hits,
                misses,
                accuracy,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for row in rows {
        out.push(row.map_err(|e| e.to_string())?);
    }
    out.sort_by(|a, b| {
        a.accuracy
            .total_cmp(&b.accuracy)
            .then_with(|| b.misses.cmp(&a.misses))
            .then_with(|| a.key.cmp(&b.key))
    });
    Ok(out)
}

fn pick_weak_key_words(
    conn: &Connection,
    keys: &[String],
    count: i64,
) -> Result<Vec<String>, String> {
    let target_count = count.clamp(5, 200) as usize;
    let target_chars: Vec<char> = keys
        .iter()
        .filter_map(|k| k.chars().next())
        .map(|c| c.to_ascii_lowercase())
        .filter(|c| c.is_ascii_lowercase())
        .take(8)
        .collect();

    let mut stmt = conn
        .prepare("SELECT word FROM words ORDER BY RANDOM() LIMIT 800")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|e| e.to_string())?;

    let mut pool = Vec::new();
    for row in rows {
        pool.push(row.map_err(|e| e.to_string())?.to_ascii_lowercase());
    }

    if !target_chars.is_empty() {
        let mut matched: Vec<(usize, String)> = pool
            .iter()
            .filter_map(|word| {
                let score = word.chars().filter(|c| target_chars.contains(c)).count();
                (score > 0).then(|| (score, word.clone()))
            })
            .collect();
        matched.sort_by(|a, b| b.0.cmp(&a.0));

        if !matched.is_empty() {
            let top: Vec<String> = matched
                .into_iter()
                .take((target_count * 3).max(40))
                .map(|(_, w)| w)
                .collect();
            let mut out = Vec::with_capacity(target_count);
            for i in 0..target_count {
                out.push(top[i % top.len()].clone());
            }
            return Ok(out);
        }
    }

    if pool.is_empty() {
        return Ok(vec![
            "practice".to_string(),
            "rhythm".to_string(),
            "steady".to_string(),
            "focus".to_string(),
        ]);
    }

    let mut out = Vec::with_capacity(target_count);
    for i in 0..target_count {
        out.push(pool[i % pool.len()].clone());
    }
    Ok(out)
}

#[tauri::command]
fn record_key_stats(state: State<'_, AppState>, entries: Vec<KeyStatDelta>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    upsert_key_stats(&conn, &entries)
}

#[tauri::command]
fn get_key_stats(state: State<'_, AppState>) -> Result<Vec<KeyStatRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    read_key_stats(&conn)
}

#[tauri::command]
fn get_weak_key_words(
    state: State<'_, AppState>,
    keys: Vec<String>,
    count: i64,
) -> Result<Vec<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    pick_weak_key_words(&conn, &keys, count)
}

#[tauri::command]
fn clear_key_stats(state: State<'_, AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM key_stats", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_setting(state: State<'_, AppState>, key: String) -> Result<Option<String>, String> {
    validate_setting_key(&key)?;
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT value FROM settings WHERE key = ?1")
        .map_err(|e| e.to_string())?;
    let value = stmt
        .query_row(params![key], |row| row.get::<_, String>(0))
        .optional()
        .map_err(|e| e.to_string())?;
    Ok(value)
}

#[tauri::command]
fn set_setting(state: State<'_, AppState>, key: String, value: String) -> Result<(), String> {
    validate_setting_key(&key)?;
    validate_setting_value(&value)?;
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

const SETTINGS_FILE_NAME: &str = "settings.json";

fn settings_json_path(data_dir: &Path) -> PathBuf {
    data_dir.join(SETTINGS_FILE_NAME)
}

fn theme_window_color(theme: &str) -> tauri::window::Color {
    match theme {
        "white" => tauri::window::Color(255, 255, 255, 255),
        "parchment" | "paper" => tauri::window::Color(243, 237, 224, 255),
        _ => tauri::window::Color(8, 9, 12, 255),
    }
}

fn apply_window_theme_color(app: &tauri::AppHandle, theme: &str) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_background_color(Some(theme_window_color(theme)));
    }
}

fn sanitize_settings_object(obj: &mut serde_json::Map<String, Value>) {
    obj.remove("profileImage");
}

fn read_settings_json(data_dir: &Path, conn: Option<&Connection>) -> serde_json::Map<String, Value> {
    let path = settings_json_path(data_dir);
    if let Ok(raw) = std::fs::read_to_string(&path) {
        if let Ok(Value::Object(mut map)) = serde_json::from_str::<Value>(&raw) {
            sanitize_settings_object(&mut map);
            return map;
        }
    }

    // One-time migration from legacy SQLite `settings` table into `settings.json`
    let mut migrated = serde_json::Map::new();
    if let Some(db) = conn {
        if let Ok(mut stmt) = db.prepare("SELECT key, value FROM settings") {
            if let Ok(rows) = stmt.query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
            }) {
                for row in rows.flatten() {
                    let (key, val) = row;
                    if let Some(name) = key.strip_prefix("settings.") {
                        if name == "profileImage" {
                            continue;
                        }
                        if let Ok(parsed) = serde_json::from_str::<Value>(&val) {
                            migrated.insert(name.to_string(), parsed);
                        }
                    }
                }
            }
        }
    }

    if !migrated.is_empty() {
        let _ = write_settings_json(data_dir, &migrated);
    }
    migrated
}

fn write_settings_json(
    data_dir: &Path,
    map: &serde_json::Map<String, Value>,
) -> Result<(), String> {
    std::fs::create_dir_all(data_dir).map_err(|e| e.to_string())?;
    let path = settings_json_path(data_dir);
    let tmp = data_dir.join("settings.json.tmp");
    let serialized = serde_json::to_string_pretty(&Value::Object(map.clone()))
        .map_err(|e| e.to_string())?;
    std::fs::write(&tmp, serialized).map_err(|e| e.to_string())?;
    if path.exists() {
        let _ = std::fs::remove_file(&path);
    }
    std::fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_settings_file(state: State<'_, AppState>) -> Result<Value, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let map = read_settings_json(&state.data_dir, Some(&conn));
    Ok(Value::Object(map))
}

#[tauri::command]
fn save_settings_file(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    settings: Value,
) -> Result<(), String> {
    let mut map = match settings {
        Value::Object(m) => m,
        _ => return Err("Settings payload must be a JSON object".to_string()),
    };
    sanitize_settings_object(&mut map);
    write_settings_json(&state.data_dir, &map)?;
    if let Some(theme) = map.get("theme").and_then(|v| v.as_str()) {
        apply_window_theme_color(&app, theme);
    }
    Ok(())
}

#[tauri::command]
fn get_all_settings(state: State<'_, AppState>) -> Result<HashMap<String, String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT key, value FROM settings")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })
        .map_err(|e| e.to_string())?;

    let mut map = HashMap::new();
    for row in rows {
        let (key, value) = row.map_err(|e| e.to_string())?;
        map.insert(key, value);
    }
    Ok(map)
}

fn read_lesson_progress(conn: &Connection) -> Result<Vec<LessonProgressRecord>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT lesson_id, best_wpm, best_accuracy, best_consistency, attempts, completed_at, updated_at
             FROM lesson_progress ORDER BY lesson_id",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(LessonProgressRecord {
                lesson_id: row.get(0)?,
                best_wpm: row.get(1)?,
                best_accuracy: row.get(2)?,
                best_consistency: row.get(3)?,
                attempts: row.get(4)?,
                completed_at: row.get(5)?,
                updated_at: row.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

fn upsert_lesson_attempt(
    conn: &Connection,
    lesson_id: &str,
    wpm: f64,
    accuracy: f64,
    consistency: f64,
    passed: bool,
) -> Result<LessonProgressRecord, String> {
    validate_lesson_id(lesson_id)?;
    let wpm = validate_finite_range("wpm", wpm, 0.0, MAX_WPM)?;
    let accuracy = validate_finite_range("accuracy", accuracy, 0.0, 100.0)?;
    let consistency = validate_finite_range("consistency", consistency, 0.0, 100.0)?;
    let now = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    let completed_value: Option<String> = if passed { Some(now.clone()) } else { None };

    conn.execute(
        "INSERT INTO lesson_progress (lesson_id, best_wpm, best_accuracy, best_consistency, attempts, completed_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, 1, ?5, ?6)
         ON CONFLICT(lesson_id) DO UPDATE SET
            best_wpm = MAX(best_wpm, excluded.best_wpm),
            best_accuracy = MAX(best_accuracy, excluded.best_accuracy),
            best_consistency = MAX(best_consistency, excluded.best_consistency),
            attempts = attempts + 1,
            completed_at = COALESCE(completed_at, excluded.completed_at),
            updated_at = excluded.updated_at",
        params![lesson_id, wpm, accuracy, consistency, completed_value, now],
    )
    .map_err(|e| e.to_string())?;

    conn.query_row(
        "SELECT lesson_id, best_wpm, best_accuracy, best_consistency, attempts, completed_at, updated_at
         FROM lesson_progress WHERE lesson_id = ?1",
        params![lesson_id],
        |row| {
            Ok(LessonProgressRecord {
                lesson_id: row.get(0)?,
                best_wpm: row.get(1)?,
                best_accuracy: row.get(2)?,
                best_consistency: row.get(3)?,
                attempts: row.get(4)?,
                completed_at: row.get(5)?,
                updated_at: row.get(6)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}

fn upsert_missed_words(conn: &Connection, words: &[String]) -> Result<(), String> {
    let now = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;
    {
        let mut stmt = tx
            .prepare(
                "INSERT INTO missed_words (word, misses, last_missed_at)
                 VALUES (?1, 1, ?2)
                 ON CONFLICT(word) DO UPDATE SET
                    misses = misses + 1,
                    last_missed_at = excluded.last_missed_at",
            )
            .map_err(|e| e.to_string())?;

        for raw in words.iter().take(100) {
            if let Some(word) = sanitize_missed_word(raw) {
                stmt.execute(params![word, now])
                    .map_err(|e| e.to_string())?;
            }
        }
    }
    tx.commit().map_err(|e| e.to_string())
}

fn read_missed_words(conn: &Connection, limit: i64) -> Result<Vec<MissedWordRecord>, String> {
    let limit = limit.clamp(1, 200);
    let mut stmt = conn
        .prepare(
            "SELECT word, misses, last_missed_at
             FROM missed_words
             ORDER BY misses DESC, last_missed_at DESC
             LIMIT ?1",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![limit], |row| {
            Ok(MissedWordRecord {
                word: row.get(0)?,
                misses: row.get(1)?,
                last_missed_at: row.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
fn get_lesson_progress(state: State<'_, AppState>) -> Result<Vec<LessonProgressRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    read_lesson_progress(&conn)
}

#[tauri::command]
fn save_lesson_attempt(
    state: State<'_, AppState>,
    lesson_id: String,
    wpm: f64,
    accuracy: f64,
    consistency: f64,
    passed: bool,
) -> Result<LessonProgressRecord, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    upsert_lesson_attempt(&conn, &lesson_id, wpm, accuracy, consistency, passed)
}

#[tauri::command]
fn record_missed_words(state: State<'_, AppState>, words: Vec<String>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    upsert_missed_words(&conn, &words)
}

#[tauri::command]
fn get_missed_words(
    state: State<'_, AppState>,
    limit: Option<i64>,
) -> Result<Vec<MissedWordRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    read_missed_words(&conn, limit.unwrap_or(30))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct GameScoreRecord {
    game_id: String,
    best_score: i64,
    best_wpm: f64,
    best_combo: i64,
    best_words: i64,
    plays: i64,
    is_favorite: bool,
    updated_at: String,
}

#[tauri::command]
fn get_game_scores(state: State<'_, AppState>) -> Result<Vec<GameScoreRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT game_id, best_score, best_wpm, best_combo, best_words, plays, is_favorite, updated_at
             FROM game_scores",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            let fav: i64 = row.get(6)?;
            Ok(GameScoreRecord {
                game_id: row.get(0)?,
                best_score: row.get(1)?,
                best_wpm: row.get(2)?,
                best_combo: row.get(3)?,
                best_words: row.get(4)?,
                plays: row.get(5)?,
                is_favorite: fav != 0,
                updated_at: row.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for item in rows {
        out.push(item.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
fn save_game_score(
    state: State<'_, AppState>,
    game_id: String,
    score: i64,
    wpm: f64,
    max_combo: i64,
    words_cleared: i64,
) -> Result<GameScoreRecord, String> {
    let clean_id = validate_game_id(&game_id)?;
    let safe_score = score.max(0);
    let safe_wpm = if wpm.is_finite() { wpm.clamp(0.0, 500.0) } else { 0.0 };
    let safe_combo = max_combo.max(0);
    let safe_words = words_cleared.max(0);
    let now = Utc::now().to_rfc3339();

    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO game_scores (game_id, best_score, best_wpm, best_combo, best_words, plays, is_favorite, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 1, 0, ?6)
         ON CONFLICT(game_id) DO UPDATE SET
           best_score = MAX(best_score, excluded.best_score),
           best_wpm = MAX(best_wpm, excluded.best_wpm),
           best_combo = MAX(best_combo, excluded.best_combo),
           best_words = MAX(best_words, excluded.best_words),
           plays = plays + 1,
           updated_at = excluded.updated_at",
        params![clean_id, safe_score, safe_wpm, safe_combo, safe_words, now],
    )
    .map_err(|e| e.to_string())?;

    conn.query_row(
        "SELECT game_id, best_score, best_wpm, best_combo, best_words, plays, is_favorite, updated_at
         FROM game_scores WHERE game_id = ?1",
        params![clean_id],
        |row| {
            let fav: i64 = row.get(6)?;
            Ok(GameScoreRecord {
                game_id: row.get(0)?,
                best_score: row.get(1)?,
                best_wpm: row.get(2)?,
                best_combo: row.get(3)?,
                best_words: row.get(4)?,
                plays: row.get(5)?,
                is_favorite: fav != 0,
                updated_at: row.get(7)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn toggle_favorite_game(
    state: State<'_, AppState>,
    game_id: String,
) -> Result<GameScoreRecord, String> {
    let clean_id = validate_game_id(&game_id)?;
    let now = Utc::now().to_rfc3339();
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO game_scores (game_id, best_score, best_wpm, best_combo, best_words, plays, is_favorite, updated_at)
         VALUES (?1, 0, 0, 0, 0, 0, 1, ?2)
         ON CONFLICT(game_id) DO UPDATE SET
           is_favorite = CASE WHEN is_favorite = 0 THEN 1 ELSE 0 END,
           updated_at = excluded.updated_at",
        params![clean_id, now],
    )
    .map_err(|e| e.to_string())?;

    conn.query_row(
        "SELECT game_id, best_score, best_wpm, best_combo, best_words, plays, is_favorite, updated_at
         FROM game_scores WHERE game_id = ?1",
        params![clean_id],
        |row| {
            let fav: i64 = row.get(6)?;
            Ok(GameScoreRecord {
                game_id: row.get(0)?,
                best_score: row.get(1)?,
                best_wpm: row.get(2)?,
                best_combo: row.get(3)?,
                best_words: row.get(4)?,
                plays: row.get(5)?,
                is_favorite: fav != 0,
                updated_at: row.get(7)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn clear_game_scores(state: State<'_, AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM game_scores", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn clear_missed_words(state: State<'_, AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM missed_words", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// Read-only dormant billing status command. Always reports unenforced offline access
/// until a real payment provider is configured and enabled.
#[tauri::command]
fn get_billing_status() -> BillingStatusSnapshot {
    current_billing_status()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let vault = LevelVault::load_or_create(&data_dir)
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e.to_string()))?;
            let conn = Connection::open(data_dir.join("typingzone.db"))?;
            init_db(&conn, &vault)?;
            let initial_settings = read_settings_json(&data_dir, Some(&conn));
            let initial_theme = initial_settings
                .get("theme")
                .and_then(|v| v.as_str())
                .unwrap_or("dark");
            apply_window_theme_color(app.handle(), initial_theme);
            app.manage(AppState {
                db: Mutex::new(conn),
                vault,
                data_dir,
                syncing_gutenberg: AtomicBool::new(false),
            });
            Ok(())
        })
        .on_page_load(|webview, _| {
            if let Some(state) = webview.try_state::<AppState>() {
                let map = read_settings_json(&state.data_dir, None);
                let theme = map
                    .get("theme")
                    .and_then(|v| v.as_str())
                    .unwrap_or("dark");
                let normalized_theme = match theme {
                    "white" => "white",
                    "parchment" | "paper" => "parchment",
                    _ => "dark",
                };
                if let Ok(json) = serde_json::to_string(&Value::Object(map)) {
                    let safe_json = escape_json_for_inline_script(&json);
                    let script = format!(
                        "window.__TZ_INITIAL_SETTINGS__={safe_json};document.documentElement.dataset.theme='{normalized_theme}';"
                    );
                    let _ = webview.eval(&script);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_words,
            get_time_words,
            get_quote,
            get_quote_count,
            get_library_counts,
            import_gutenberg_quotes,
            reset_quote_library,
            save_result,
            get_history,
            get_history_page,
            delete_result,
            clear_history,
            get_stats,
            get_levels,
            save_level_attempt,
            record_key_stats,
            get_key_stats,
            get_weak_key_words,
            clear_key_stats,
            get_lesson_progress,
            save_lesson_attempt,
            record_missed_words,
            get_missed_words,
            clear_missed_words,
            get_game_scores,
            save_game_score,
            toggle_favorite_game,
            clear_game_scores,
            get_setting,
            set_setting,
            get_all_settings,
            load_settings_file,
            save_settings_file,
            get_billing_status
        ])
        .run(tauri::generate_context!())
        .expect("error while running TypingZone");
}

#[cfg(test)]
mod tests {
    use super::*;
    use aes_gcm::{
        aead::{Aead, KeyInit},
        Aes256Gcm, Key, Nonce,
    };

    fn test_vault() -> LevelVault {
        LevelVault::from_secret([0x42; 32])
    }

    fn setup_memory_db() -> (Connection, LevelVault) {
        let conn = Connection::open_in_memory().expect("in-memory sqlite");
        let vault = test_vault();
        init_db(&conn, &vault).expect("init_db should succeed");
        (conn, vault)
    }

    #[test]
    fn bundled_texts_are_clean_lowercase_and_complete() {
        let data: Value = serde_json::from_str(include_str!("../../src/data/texts.json"))
            .expect("bundled text library should be valid JSON");
        let mut total = 0;

        for key in ["easy", "medium", "hard"] {
            let items = data[key].as_array().expect("text group should be an array");
            for item in items {
                let raw = item.as_str().expect("text should be a string");
                let text = clean_quote_text(raw).expect("bundled text should pass validation");
                assert!(!text.contains("  "));
                assert!(text.is_ascii());
                assert_eq!(text, text.to_ascii_lowercase());
                total += 1;
            }
        }

        assert_eq!(total, 200);
    }

    #[test]
    fn typographic_punctuation_is_normalized() {
        let text = normalize_quote("“Don’t stop”—she said.\u{00a0}Then she left…");
        assert_eq!(text, "\"Don't stop\"-she said. Then she left.");
        assert!(text.is_ascii());
    }

    #[test]
    fn gutenberg_extracts_clean_lowercase_for_all_three_methods() {
        let body = "*** START OF THE PROJECT GUTENBERG EBOOK TEST ***\nCHAPTER I\n\nA clear plan turns a busy week into a series of manageable steps. It also leaves room for quiet rest and steady focus every morning.\n\n*** END OF THE PROJECT GUTENBERG EBOOK TEST ***";

        let quotes = extract_quotes(body, 10);
        assert_eq!(quotes.len(), 1);
        assert!(quotes[0].contains("a clear plan"));
        assert_eq!(quotes[0], quotes[0].to_ascii_lowercase());
        assert!(!quotes[0].contains("gutenberg"));
        assert!(!quotes[0].contains("chapter"));

        let mut seen_time = HashSet::new();
        let time_passages = extract_time_passages(body, 10, &mut seen_time);
        assert_eq!(time_passages.len(), 1);
        assert_eq!(time_passages[0], time_passages[0].to_ascii_lowercase());

        let mut seen_words = HashSet::new();
        let words = extract_clean_words(body, 10, &mut seen_words);
        assert_eq!(words.len(), 10);
        assert!(words
            .iter()
            .all(|w| w.chars().all(|c| c.is_ascii_lowercase())));
    }

    #[test]
    fn junk_sentences_are_filtered() {
        assert!(
            clean_quote_text("http://example.com this is not a usable passage for typing.")
                .is_none()
        );
        assert!(
            clean_quote_text("ALL CAPS TEXT SHOULD NOT FILL THE TYPING LIBRARY AT ALL.").is_none()
        );
    }

    #[test]
    fn level_schema_has_no_plaintext_progress_columns() {
        let (conn, _vault) = setup_memory_db();
        let level_cols = table_columns(&conn, "levels").unwrap();
        assert!(!level_cols.contains("best_wpm"));
        assert!(!level_cols.contains("best_accuracy"));
        assert!(!level_cols.contains("attempts"));
        assert!(!level_cols.contains("completed_at"));
        assert!(level_cols.contains("progress"));
        assert!(level_cols.contains("nonce"));

        let attempt_cols = table_columns(&conn, "level_attempts").unwrap();
        assert!(!attempt_cols.contains("wpm"));
        assert!(!attempt_cols.contains("accuracy"));
        assert!(!attempt_cols.contains("passed"));
        assert!(attempt_cols.contains("payload"));
        assert!(attempt_cols.contains("record_id"));

        let counts = read_library_counts(&conn).unwrap();
        assert!(counts.words > 0);
        assert!(counts.quotes >= 200);
        assert!(counts.time > 0);
    }

    #[test]
    fn level_aad_prevents_row_swapping_attack() {
        let (conn, vault) = setup_memory_db();

        let saved = record_level_attempt_with_vault(&conn, &vault, 1, 25.0, 96.0)
            .expect("level 1 should succeed");
        assert!(saved.completed_at.is_some());

        conn.execute(
            "UPDATE levels
             SET progress = (SELECT progress FROM levels WHERE level = 1),
                 nonce = (SELECT nonce FROM levels WHERE level = 1)
             WHERE level = 2",
            [],
        )
        .unwrap();

        let levels = read_levels_with_vault(&conn, &vault).unwrap();
        let lvl2 = levels.iter().find(|r| r.level == 2).unwrap();
        assert!(lvl2.tampered);
        assert!(lvl2.completed_at.is_none());

        let err = record_level_attempt_with_vault(&conn, &vault, 3, 50.0, 99.0).unwrap_err();
        assert!(err.contains("integrity check failed"));

        let err2 = record_level_attempt_with_vault(&conn, &vault, 2, 50.0, 99.0).unwrap_err();
        assert!(err2.contains("integrity check failed"));
    }

    #[test]
    fn locked_level_is_rejected_and_unlocked_after_pass() {
        let (conn, vault) = setup_memory_db();

        let err = record_level_attempt_with_vault(&conn, &vault, 2, 40.0, 98.0).unwrap_err();
        assert_eq!(err, "Level locked");

        let fail = record_level_attempt_with_vault(&conn, &vault, 1, 5.0, 80.0).unwrap();
        assert!(fail.completed_at.is_none());
        assert_eq!(fail.attempts, 1);
        assert_eq!(
            record_level_attempt_with_vault(&conn, &vault, 2, 40.0, 98.0).unwrap_err(),
            "Level locked"
        );

        let pass = record_level_attempt_with_vault(&conn, &vault, 1, 18.0, 95.0).unwrap();
        assert!(pass.completed_at.is_some());
        assert_eq!(pass.attempts, 2);

        let lvl2 = record_level_attempt_with_vault(&conn, &vault, 2, 22.0, 96.0).unwrap();
        assert!(lvl2.completed_at.is_some());

        let (record_id, payload, nonce): (Vec<u8>, Vec<u8>, Vec<u8>) = conn
            .query_row(
                "SELECT record_id, payload, nonce FROM level_attempts WHERE level = 2 LIMIT 1",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
            )
            .unwrap();
        let decoded = vault
            .decrypt_level_attempt(2, &record_id, &payload, &nonce)
            .unwrap();
        assert!(decoded.passed);
        assert_eq!(decoded.wpm, 22.0);
        assert!(vault
            .decrypt_level_attempt(3, &record_id, &payload, &nonce)
            .is_err());
    }

    #[test]
    fn seamless_v1_to_v3_migration_preserves_progress_and_drops_plaintext() {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE levels (
                level INTEGER PRIMARY KEY,
                image_name TEXT NOT NULL,
                best_wpm REAL NOT NULL DEFAULT 0,
                best_accuracy REAL NOT NULL DEFAULT 0,
                attempts INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT,
                progress BLOB,
                nonce BLOB
             );
             CREATE TABLE level_attempts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                level INTEGER NOT NULL,
                wpm REAL NOT NULL,
                accuracy REAL NOT NULL,
                passed INTEGER NOT NULL,
                created_at TEXT NOT NULL
             );",
        )
        .unwrap();

        let legacy_progress = LevelProgress {
            best_wpm: 42.5,
            best_accuracy: 98.2,
            attempts: 3,
            completed_at: Some("2026-01-01T00:00:00.000Z".to_string()),
        };
        let cipher = Aes256Gcm::new(Key::<Aes256Gcm>::from_slice(
            b"TypingZone-Levels-Key-2026-00001",
        ));
        let nonce_bytes = [7u8; 12];
        let v1_ct = cipher
            .encrypt(
                Nonce::from_slice(&nonce_bytes),
                serde_json::to_vec(&legacy_progress).unwrap().as_ref(),
            )
            .unwrap();

        conn.execute(
            "INSERT INTO levels (level, image_name, best_wpm, best_accuracy, attempts, completed_at, progress, nonce)
             VALUES (1, 'level-1.webp', 42.5, 98.2, 3, '2026-01-01T00:00:00.000Z', ?1, ?2)",
            params![v1_ct, nonce_bytes.as_slice()],
        )
        .unwrap();
        conn.execute(
            "INSERT INTO level_attempts (level, wpm, accuracy, passed, created_at)
             VALUES (1, 42.5, 98.2, 1, '2026-01-01T00:00:00.000Z')",
            [],
        )
        .unwrap();

        let vault = test_vault();
        init_db(&conn, &vault).expect("v1 -> v3 migration should succeed");

        let version: i64 = conn
            .query_row("PRAGMA user_version", [], |row| row.get(0))
            .unwrap();
        assert_eq!(version, SCHEMA_VERSION);

        let levels = read_levels_with_vault(&conn, &vault).unwrap();
        assert_eq!(levels.len(), 30);
        assert_eq!(levels[0].best_wpm, 42.5);
        assert_eq!(levels[0].best_accuracy, 98.2);
        assert_eq!(levels[0].attempts, 3);
        assert_eq!(
            levels[0].completed_at.as_deref(),
            Some("2026-01-01T00:00:00.000Z")
        );
        assert!(!levels[0].tampered);

        let cols = table_columns(&conn, "levels").unwrap();
        assert!(!cols.contains("best_wpm"));
    }

    #[test]
    fn validation_rejects_nan_invalid_urls_and_bad_levels() {
        assert!(validate_finite_range("wpm", f64::NAN, 0.0, MAX_WPM).is_err());
        assert!(validate_finite_range("wpm", f64::INFINITY, 0.0, MAX_WPM).is_err());
        assert!(validate_finite_range("wpm", -1.0, 0.0, MAX_WPM).is_err());
        assert!(validate_level(0).is_err());
        assert!(validate_level(31).is_err());
        assert!(validate_mode("invalid").is_err());
        assert!(validate_setting_key("settings.profileImage").is_err());
        assert!(validate_setting_key("bad key!").is_err());

        assert!(is_allowed_gutenberg_url("https://www.gutenberg.org/files/1342/1342-0.txt"));
        assert!(is_allowed_gutenberg_url("https://gutenberg.org/cache/epub/11/pg11.txt"));
        assert!(!is_allowed_gutenberg_url("http://www.gutenberg.org/files/1342/1342-0.txt"));
        assert!(!is_allowed_gutenberg_url("https://evil.example.com/gutenberg.org/1.txt"));
        assert!(!is_allowed_gutenberg_url("http://127.0.0.1:8080/secret"));
    }

    #[test]
    fn quote_difficulty_maps_typing_tiers() {
        assert_eq!(map_quote_difficulty("beginner"), Some("easy"));
        assert_eq!(map_quote_difficulty("intermediate"), Some("medium"));
        assert_eq!(map_quote_difficulty("advanced"), Some("hard"));
        assert_eq!(map_quote_difficulty("mixed"), None);
    }

    #[test]
    fn quote_lengths_separate_short_and_long_passages() {
        let short = "one two three four five six seven eight nine ten";
        let long = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen";
        assert!(quote_length_matches(short, "short"));
        assert!(!quote_length_matches(short, "long"));
        assert!(quote_length_matches(long, "long"));
        assert!(!quote_length_matches(long, "short"));
        assert!(!quote_length_matches(long, "unknown"));
    }

    #[test]
    fn key_stats_record_aggregate_and_pick_weak_words() {
        let (conn, _vault) = setup_memory_db();
        upsert_key_stats(
            &conn,
            &[
                KeyStatDelta {
                    key: "P".into(),
                    hits: 6,
                    misses: 4,
                },
                KeyStatDelta {
                    key: "e".into(),
                    hits: 19,
                    misses: 1,
                },
                KeyStatDelta {
                    key: " ".into(),
                    hits: 10,
                    misses: 0,
                },
            ],
        )
        .unwrap();

        let stats = read_key_stats(&conn).unwrap();
        assert_eq!(stats.len(), 2);
        assert_eq!(stats[0].key, "p");
        assert_eq!(stats[0].accuracy, 60.0);
        assert_eq!(stats[1].key, "e");
        assert_eq!(stats[1].accuracy, 95.0);

        let drill = pick_weak_key_words(&conn, &["p".into()], 20).unwrap();
        assert_eq!(drill.len(), 20);
        assert!(drill.iter().all(|w| w.contains('p')));
    }

    #[test]
    fn v4_tables_consistency_streaks_lessons_and_missed_words_work() {
        let (conn, _vault) = setup_memory_db();

        let r1 = insert_result_record(
            &conn,
            NewResult {
                wpm: 62.0,
                raw_wpm: 65.0,
                accuracy: 97.5,
                consistency: 88.4,
                max_streak: 48,
                mode: "words".into(),
                mode_limit: 25,
                errors: 2,
                duration: 24.0,
            },
        )
        .unwrap();
        assert!(r1.is_personal_best);
        assert_eq!(r1.consistency, 88.4);
        assert_eq!(r1.max_streak, 48);

        let r2 = insert_result_record(
            &conn,
            NewResult {
                wpm: 58.0,
                raw_wpm: 61.0,
                accuracy: 96.0,
                consistency: 84.0,
                max_streak: 32,
                mode: "words".into(),
                mode_limit: 25,
                errors: 3,
                duration: 26.0,
            },
        )
        .unwrap();
        assert!(!r2.is_personal_best);

        let stats = read_stats_snapshot(&conn, Utc::now().date_naive()).unwrap();
        assert_eq!(stats.current_streak, 1);
        assert_eq!(stats.longest_streak, 1);
        assert_eq!(stats.today_tests, 2);
        assert!((stats.avg_consistency - 86.2).abs() < 0.01);

        let lesson = upsert_lesson_attempt(&conn, "home-left", 34.0, 98.0, 91.5, true).unwrap();
        assert!(lesson.completed_at.is_some());
        assert_eq!(lesson.attempts, 1);
        let lessons = read_lesson_progress(&conn).unwrap();
        assert_eq!(lessons.len(), 1);
        assert_eq!(lessons[0].lesson_id, "home-left");

        upsert_missed_words(
            &conn,
            &["Rhythm,".into(), "rhythm".into(), "focus!".into(), "12345".into()],
        )
        .unwrap();
        let missed = read_missed_words(&conn, 10).unwrap();
        assert_eq!(missed.len(), 2);
        assert_eq!(missed[0].word, "rhythm");
        assert_eq!(missed[0].misses, 2);
        assert_eq!(missed[1].word, "focus");
    }

    #[test]
    fn v3_to_v4_migration_adds_columns_and_backfills_daily_activity() {
        let conn = Connection::open_in_memory().unwrap();
        let vault = test_vault();
        create_v2_level_tables(&conn).unwrap();
        seed_missing_v2_levels(&conn, &vault).unwrap();
        conn.execute_batch(
            "CREATE TABLE results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                wpm REAL NOT NULL,
                raw_wpm REAL NOT NULL,
                accuracy REAL NOT NULL,
                mode TEXT NOT NULL,
                mode_limit INTEGER NOT NULL DEFAULT 0,
                errors INTEGER NOT NULL DEFAULT 0,
                duration REAL NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
             );
             INSERT INTO results (wpm, raw_wpm, accuracy, mode, mode_limit, errors, duration, created_at)
             VALUES (55.0, 58.0, 96.0, 'words', 25, 2, 27.0, '2026-05-01T10:00:00.000Z'),
                    (61.0, 64.0, 97.5, 'words', 25, 1, 25.0, '2026-05-02T11:00:00.000Z'),
                    (64.0, 66.0, 98.0, 'words', 25, 1, 24.0, '2026-05-03T12:00:00.000Z');
             PRAGMA user_version = 3;",
        )
        .unwrap();

        init_db(&conn, &vault).expect("v3 -> v4 migration should succeed");

        let cols = table_columns(&conn, "results").unwrap();
        assert!(cols.contains("consistency"));
        assert!(cols.contains("max_streak"));

        let stats =
            read_stats_snapshot(&conn, NaiveDate::from_ymd_opt(2026, 5, 3).unwrap()).unwrap();
        assert_eq!(stats.current_streak, 3);
        assert_eq!(stats.longest_streak, 3);
        assert_eq!(stats.today_tests, 1);
    }

    #[test]
    fn gutenberg_sync_replaces_existing_without_duplicates() {
        let conn = Connection::open_in_memory().unwrap();
        let vault = test_vault();
        init_db(&conn, &vault).unwrap();

        let seed_counts = read_library_counts(&conn).unwrap();

        let batch_a_quotes = vec![
            "a quiet morning reveals the steady cadence of careful practice.".to_string(),
            "clear light moves across the wooden desk as pages turn slowly.".to_string(),
        ];
        let batch_a_time = vec![
            "steady hands glide over the home row while calm breath guides every keystroke."
                .to_string(),
        ];
        let batch_a_words = vec!["cadencex".to_string(), "glidex".to_string()];

        let first =
            apply_gutenberg_sync(&conn, &batch_a_quotes, &batch_a_time, &batch_a_words, 2).unwrap();
        assert!(!first.updated);
        assert_eq!(first.quotes_total, seed_counts.quotes + 2);
        assert_eq!(first.time_total, seed_counts.time + 1);
        assert_eq!(first.words_total, seed_counts.words + 2);
        assert_eq!(read_gutenberg_start_page(&conn), 2);

        // Re-syncing the exact same batch never duplicates rows
        let repeat =
            apply_gutenberg_sync(&conn, &batch_a_quotes, &batch_a_time, &batch_a_words, 3).unwrap();
        assert!(repeat.updated);
        assert_eq!(repeat.quotes_total, seed_counts.quotes + 2);
        assert_eq!(repeat.time_total, seed_counts.time + 1);
        assert_eq!(repeat.words_total, seed_counts.words + 2);

        // Re-syncing with a new batch replaces the old Gutenberg rows cleanly while keeping seeds
        let batch_b_quotes = vec![
            "fresh chapters arrive from classic shelves with crisp rhythm and tone.".to_string(),
        ];
        let batch_b_time = vec![
            "new passages replace earlier synced entries while built in pools remain intact."
                .to_string(),
        ];
        let batch_b_words = vec!["chapterx".to_string()];

        let second =
            apply_gutenberg_sync(&conn, &batch_b_quotes, &batch_b_time, &batch_b_words, 4).unwrap();
        assert!(second.updated);
        assert_eq!(second.quotes_total, seed_counts.quotes + 1);
        assert_eq!(second.time_total, seed_counts.time + 1);
        assert_eq!(second.words_total, seed_counts.words + 1);

        let old_exists: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM quotes WHERE text = ?1",
                params![&batch_a_quotes[0]],
                |row| row.get(0),
            )
            .unwrap();
        let new_exists: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM quotes WHERE text = ?1",
                params![&batch_b_quotes[0]],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(old_exists, 0);
        assert_eq!(new_exists, 1);
    }
}
