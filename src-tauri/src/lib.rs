use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;

use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Key, Nonce,
};
use chrono::{SecondsFormat, Utc};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{Manager, State};

struct AppState {
    db: Mutex<Connection>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct ResultRecord {
    id: i64,
    wpm: f64,
    raw_wpm: f64,
    accuracy: f64,
    mode: String,
    mode_limit: i64,
    errors: i64,
    duration: f64,
    created_at: String,
}

#[derive(Debug, Deserialize)]
struct NewResult {
    wpm: f64,
    raw_wpm: f64,
    accuracy: f64,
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
    total_seconds: f64,
    total_words: i64,
}

#[derive(Debug, Serialize)]
struct LevelRecord {
    level: i64,
    image_name: String,
    best_wpm: f64,
    best_accuracy: f64,
    attempts: i64,
    completed_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Default)]
struct LevelProgress {
    best_wpm: f64,
    best_accuracy: f64,
    attempts: i64,
    completed_at: Option<String>,
}

const LEVEL_KEY: &[u8; 32] = b"TypingZone-Levels-Key-2026-00001";

fn encrypt_level_progress(progress: &LevelProgress) -> Result<(Vec<u8>, Vec<u8>), String> {
    let key = Key::<Aes256Gcm>::from_slice(LEVEL_KEY);
    let cipher = Aes256Gcm::new(key);
    let mut nonce_bytes = [0u8; 12];
    getrandom::fill(&mut nonce_bytes).map_err(|e| e.to_string())?;
    let nonce = Nonce::from_slice(&nonce_bytes);
    let plaintext = serde_json::to_vec(progress).map_err(|e| e.to_string())?;
    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_ref())
        .map_err(|e| e.to_string())?;
    Ok((ciphertext, nonce_bytes.to_vec()))
}

fn decrypt_level_progress(ciphertext: &[u8], nonce_bytes: &[u8]) -> Result<LevelProgress, String> {
    if nonce_bytes.len() != 12 {
        return Err("Invalid level nonce".to_string());
    }
    let key = Key::<Aes256Gcm>::from_slice(LEVEL_KEY);
    let cipher = Aes256Gcm::new(key);
    let nonce = Nonce::from_slice(nonce_bytes);
    let plaintext = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|e| e.to_string())?;
    serde_json::from_slice(&plaintext).map_err(|e| e.to_string())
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

#[derive(Debug, Serialize)]
struct QuoteImport {
    imported: i64,
    total: i64,
}

#[derive(Debug, Deserialize)]
struct GutendexPage {
    results: Vec<GutendexBook>,
}

#[derive(Debug, Deserialize)]
struct GutendexBook {
    formats: HashMap<String, String>,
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
            return Some(url.clone());
        }
    }
    formats
        .iter()
        .find(|(key, _)| key.starts_with("text/plain"))
        .map(|(_, url)| url.clone())
}

fn normalize_sentence(raw: &str) -> String {
    raw.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn is_quote_candidate(text: &str) -> bool {
    let length = text.chars().count();
    if !(45..=190).contains(&length) {
        return false;
    }

    let words: Vec<&str> = text.split_whitespace().collect();
    if words.len() < 7 || words.len() > 32 {
        return false;
    }
    if !text.ends_with('.') && !text.ends_with('!') && !text.ends_with('?') {
        return false;
    }

    let lowered = text.to_ascii_lowercase();
    if lowered.contains("gutenberg")
        || lowered.contains("chapter")
        || lowered.contains("illustration")
        || lowered.contains("http")
    {
        return false;
    }
    if text.contains('_') || text.contains('*') {
        return false;
    }
    if text.chars().filter(|c| c.is_ascii_digit()).count() > 3 {
        return false;
    }

    let letters: Vec<char> = text.chars().filter(|c| c.is_alphabetic()).collect();
    if !letters.is_empty()
        && letters.iter().filter(|c| c.is_uppercase()).count() * 2 > letters.len()
    {
        return false;
    }

    let first = text.chars().next().unwrap_or(' ');
    first.is_alphabetic() || matches!(first, '"' | '\'' | '“' | '‘')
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

fn extract_quotes(text: &str, max: usize) -> Vec<String> {
    let mut body = text;
    if let Some(start) = body.find("*** START OF THE PROJECT GUTENBERG EBOOK") {
        if let Some(newline) = body[start..].find('\n') {
            body = &body[start + newline + 1..];
        }
    }
    if let Some(end) = body.find("*** END OF THE PROJECT GUTENBERG EBOOK") {
        body = &body[..end];
    }

    let mut quotes = Vec::new();
    let mut seen = std::collections::HashSet::new();
    let mut current = String::new();

    for ch in body.chars() {
        match ch {
            '\r' => continue,
            '\n' | '\t' => current.push(' '),
            _ => current.push(ch),
        }
        if current.len() > 500 {
            current.clear();
            continue;
        }
        if matches!(ch, '.' | '!' | '?') {
            let candidate = normalize_sentence(&current);
            if is_quote_candidate(&candidate) {
                let key = candidate.to_lowercase();
                if seen.insert(key) {
                    quotes.push(candidate);
                    if quotes.len() >= max {
                        break;
                    }
                }
            }
            current.clear();
        }
    }

    quotes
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

fn seed(conn: &Connection) -> rusqlite::Result<()> {
    let data: Value =
        serde_json::from_str(include_str!("../resources/words.json")).unwrap_or(Value::Null);

    let mut beginner = Vec::new();
    let mut intermediate = Vec::new();
    let mut advanced = Vec::new();
    collect_strings(&data["beginner"], &mut beginner);
    collect_strings(&data["intermediate"], &mut intermediate);
    collect_strings(&data["advanced"], &mut advanced);

    let mut easy = Vec::new();
    let mut medium = Vec::new();
    let mut hard = Vec::new();
    collect_strings(&data["sentences"]["easy"], &mut easy);
    collect_strings(&data["sentences"]["medium"], &mut medium);
    collect_strings(&data["sentences"]["hard"], &mut hard);

    let tx = conn.unchecked_transaction()?;

    {
        let mut insert_word =
            tx.prepare("INSERT OR IGNORE INTO words (word, difficulty) VALUES (?1, ?2)")?;
        for (difficulty, list) in [
            ("beginner", &beginner),
            ("intermediate", &intermediate),
            ("advanced", &advanced),
        ] {
            for word in list {
                // Keep the pool clean: single tokens only for word mode.
                if word.split_whitespace().count() == 1 {
                    insert_word.execute(params![word, difficulty])?;
                }
            }
        }

        let mut insert_quote =
            tx.prepare("INSERT OR IGNORE INTO quotes (text, difficulty) VALUES (?1, ?2)")?;
        for (difficulty, list) in [("easy", &easy), ("medium", &medium), ("hard", &hard)] {
            for text in list {
                insert_quote.execute(params![text, difficulty])?;
            }
        }
    }

    tx.commit()?;
    Ok(())
}

fn migrate_level_progress(conn: &Connection) -> rusqlite::Result<()> {
    let rows = {
        let mut stmt = conn.prepare(
            "SELECT level, best_wpm, best_accuracy, attempts, completed_at
             FROM levels WHERE progress IS NULL AND nonce IS NULL",
        )?;
        let mapped = stmt.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)?,
                row.get::<_, f64>(1)?,
                row.get::<_, f64>(2)?,
                row.get::<_, i64>(3)?,
                row.get::<_, Option<String>>(4)?,
            ))
        })?;
        mapped.collect::<rusqlite::Result<Vec<_>>>()?
    };

    for (level, best_wpm, best_accuracy, attempts, completed_at) in rows {
        let progress = LevelProgress {
            best_wpm,
            best_accuracy,
            attempts,
            completed_at,
        };
        let (ciphertext, nonce) =
            encrypt_level_progress(&progress).map_err(rusqlite::Error::InvalidParameterName)?;
        conn.execute(
            "UPDATE levels SET progress = ?1, nonce = ?2 WHERE level = ?3",
            params![ciphertext, nonce, level],
        )?;
    }
    Ok(())
}

fn init_db(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA synchronous = NORMAL;
         PRAGMA busy_timeout = 5000;
         PRAGMA temp_store = MEMORY;
         PRAGMA foreign_keys = ON;

         CREATE TABLE IF NOT EXISTS words (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            word TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            UNIQUE(word, difficulty)
         );
         CREATE INDEX IF NOT EXISTS idx_words_difficulty ON words(difficulty);

         CREATE TABLE IF NOT EXISTS quotes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            text TEXT NOT NULL UNIQUE,
            difficulty TEXT NOT NULL
         );

         CREATE TABLE IF NOT EXISTS results (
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
         CREATE INDEX IF NOT EXISTS idx_results_created ON results(created_at DESC);

         CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
         );

         CREATE TABLE IF NOT EXISTS levels (
            level INTEGER PRIMARY KEY,
            image_name TEXT NOT NULL,
            best_wpm REAL NOT NULL DEFAULT 0,
            best_accuracy REAL NOT NULL DEFAULT 0,
            attempts INTEGER NOT NULL DEFAULT 0,
            completed_at TEXT,
            progress BLOB,
            nonce BLOB
         );

         CREATE TABLE IF NOT EXISTS level_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            level INTEGER NOT NULL REFERENCES levels(level) ON DELETE CASCADE,
            wpm REAL NOT NULL,
            accuracy REAL NOT NULL,
            passed INTEGER NOT NULL,
            created_at TEXT NOT NULL
         );

         CREATE INDEX IF NOT EXISTS idx_levels_incomplete
            ON levels(level) WHERE completed_at IS NULL;
         CREATE INDEX IF NOT EXISTS idx_levels_completed
            ON levels(completed_at) WHERE completed_at IS NOT NULL;
         CREATE INDEX IF NOT EXISTS idx_level_attempts_level_created
            ON level_attempts(level, created_at DESC);
         CREATE INDEX IF NOT EXISTS idx_level_attempts_passed
            ON level_attempts(level, created_at DESC) WHERE passed = 1;",
    )?;

    let _ = conn.execute("ALTER TABLE levels ADD COLUMN progress BLOB", []);
    let _ = conn.execute("ALTER TABLE levels ADD COLUMN nonce BLOB", []);

    for level in 1..=30 {
        conn.execute(
            "INSERT OR IGNORE INTO levels (level, image_name) VALUES (?1, ?2)",
            params![level, format!("level-{level}.webp")],
        )?;
    }

    conn.execute(
        "UPDATE levels
         SET image_name = replace(image_name, '.jpg', '.webp')
         WHERE image_name LIKE 'level-%.jpg'",
        [],
    )?;

    migrate_level_progress(conn)?;

    let word_count: i64 = conn.query_row("SELECT COUNT(*) FROM words", [], |row| row.get(0))?;
    let quote_count: i64 = conn.query_row("SELECT COUNT(*) FROM quotes", [], |row| row.get(0))?;
    if word_count == 0 || quote_count == 0 {
        seed(conn)?;
    }
    Ok(())
}

#[tauri::command]
fn get_words(
    state: State<'_, AppState>,
    difficulty: String,
    count: i64,
) -> Result<Vec<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let count = count.clamp(1, 2000);

    let mut words = Vec::new();
    if difficulty == "mixed" || difficulty == "all" {
        let mut stmt = conn
            .prepare("SELECT word FROM words ORDER BY RANDOM() LIMIT ?1")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![count], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            words.push(row.map_err(|e| e.to_string())?);
        }
    } else {
        let mut stmt = conn
            .prepare("SELECT word FROM words WHERE difficulty = ?1 ORDER BY RANDOM() LIMIT ?2")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![difficulty, count], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        for row in rows {
            words.push(row.map_err(|e| e.to_string())?);
        }
    }

    if words.is_empty() {
        // Graceful fallback so the UI never renders an empty test.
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
fn get_quote(state: State<'_, AppState>, difficulty: String) -> Result<String, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let query = if difficulty == "mixed" || difficulty == "all" {
        "SELECT text FROM quotes ORDER BY RANDOM() LIMIT 1"
    } else {
        "SELECT text FROM quotes WHERE difficulty = ?1 ORDER BY RANDOM() LIMIT 1"
    };

    let mut stmt = conn.prepare(query).map_err(|e| e.to_string())?;
    let result = if difficulty == "mixed" || difficulty == "all" {
        stmt.query_row([], |row| row.get::<_, String>(0))
    } else {
        stmt.query_row(params![difficulty], |row| row.get::<_, String>(0))
    };

    match result {
        Ok(text) => Ok(text),
        Err(_) => Ok("The quick brown fox jumps over the lazy dog.".to_string()),
    }
}

#[tauri::command]
fn get_quote_count(state: State<'_, AppState>) -> Result<i64, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.query_row("SELECT COUNT(*) FROM quotes", [], |row| row.get(0))
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn import_gutenberg_quotes(
    state: State<'_, AppState>,
    count: i64,
) -> Result<QuoteImport, String> {
    let target = count.clamp(5, 100) as usize;
    let client = reqwest::Client::builder()
        .user_agent("TypingZone/2.0")
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())?;

    let page: GutendexPage = client
        .get("https://gutendex.com/books/?languages=en&mime_type=text%2Fplain&sort=popular")
        .send()
        .await
        .map_err(|e| format!("Could not reach Project Gutenberg: {e}"))?
        .error_for_status()
        .map_err(|e| e.to_string())?
        .json()
        .await
        .map_err(|e| e.to_string())?;

    let mut collected = Vec::new();
    for book in page.results.iter().take(8) {
        if collected.len() >= target {
            break;
        }
        let Some(url) = pick_plain_text_url(&book.formats) else {
            continue;
        };
        let Ok(response) = client.get(&url).send().await else {
            continue;
        };
        if !response.status().is_success() {
            continue;
        }
        let Ok(text) = response.text().await else {
            continue;
        };
        collected.extend(extract_quotes(&text, target - collected.len()));
    }

    if collected.is_empty() {
        return Err("Project Gutenberg returned no usable quotes. Try again later.".into());
    }

    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut imported = 0;
    for quote in &collected {
        imported += conn
            .execute(
                "INSERT OR IGNORE INTO quotes (text, difficulty) VALUES (?1, ?2)",
                params![quote, classify_quote(quote)],
            )
            .map_err(|e| e.to_string())? as i64;
    }
    let total: i64 = conn
        .query_row("SELECT COUNT(*) FROM quotes", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;

    Ok(QuoteImport { imported, total })
}

#[tauri::command]
fn save_result(state: State<'_, AppState>, result: NewResult) -> Result<ResultRecord, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let created_at = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);

    conn.execute(
        "INSERT INTO results (wpm, raw_wpm, accuracy, mode, mode_limit, errors, duration, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            result.wpm,
            result.raw_wpm,
            result.accuracy,
            result.mode,
            result.mode_limit,
            result.errors,
            result.duration,
            created_at
        ],
    )
    .map_err(|e| e.to_string())?;

    let id = conn.last_insert_rowid();
    Ok(ResultRecord {
        id,
        wpm: result.wpm,
        raw_wpm: result.raw_wpm,
        accuracy: result.accuracy,
        mode: result.mode,
        mode_limit: result.mode_limit,
        errors: result.errors,
        duration: result.duration,
        created_at,
    })
}

#[tauri::command]
fn get_history(state: State<'_, AppState>, limit: i64) -> Result<Vec<ResultRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let limit = limit.clamp(1, 1000);
    let mut stmt = conn
        .prepare(
            "SELECT id, wpm, raw_wpm, accuracy, mode, mode_limit, errors, duration, created_at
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
                mode: row.get(4)?,
                mode_limit: row.get(5)?,
                errors: row.get(6)?,
                duration: row.get(7)?,
                created_at: row.get(8)?,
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
fn delete_result(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM results WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn clear_history(state: State<'_, AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM results", [])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_stats(state: State<'_, AppState>) -> Result<Stats, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT COUNT(*),
                    COALESCE(AVG(wpm), 0),
                    COALESCE(MAX(wpm), 0),
                    COALESCE(AVG(accuracy), 0),
                    COALESCE(SUM(duration), 0),
                    COALESCE(SUM(wpm * duration / 60.0), 0)
             FROM results",
        )
        .map_err(|e| e.to_string())?;

    let stats = stmt
        .query_row([], |row| {
            Ok(Stats {
                total_tests: row.get(0)?,
                avg_wpm: row.get(1)?,
                best_wpm: row.get(2)?,
                avg_accuracy: row.get(3)?,
                total_seconds: row.get(4)?,
                total_words: row.get::<_, f64>(5)?.round() as i64,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(stats)
}

#[tauri::command]
fn get_levels(state: State<'_, AppState>) -> Result<Vec<LevelRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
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
                row.get::<_, Option<Vec<u8>>>(2)?,
                row.get::<_, Option<Vec<u8>>>(3)?,
            ))
        })
        .map_err(|e| e.to_string())?;

    let mut levels = Vec::new();
    for row in rows {
        let (level, image_name, progress, nonce) = row.map_err(|e| e.to_string())?;
        let state = match (progress, nonce) {
            (Some(ciphertext), Some(nonce)) => {
                decrypt_level_progress(&ciphertext, &nonce).unwrap_or_default()
            }
            _ => LevelProgress::default(),
        };
        levels.push(LevelRecord {
            level,
            image_name,
            best_wpm: state.best_wpm,
            best_accuracy: state.best_accuracy,
            attempts: state.attempts,
            completed_at: state.completed_at,
        });
    }
    Ok(levels)
}

#[tauri::command]
fn save_level_attempt(
    state: State<'_, AppState>,
    level: i64,
    wpm: f64,
    accuracy: f64,
) -> Result<LevelRecord, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let level = level.clamp(1, 30);
    let wpm = wpm.clamp(0.0, 500.0);
    let accuracy = accuracy.clamp(0.0, 100.0);
    let created_at = Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true);
    let tx = conn.unchecked_transaction().map_err(|e| e.to_string())?;

    if level > 1 {
        let previous = tx
            .query_row(
                "SELECT progress, nonce FROM levels WHERE level = ?1",
                params![level - 1],
                |row| {
                    Ok((
                        row.get::<_, Option<Vec<u8>>>(0)?,
                        row.get::<_, Option<Vec<u8>>>(1)?,
                    ))
                },
            )
            .optional()
            .map_err(|e| e.to_string())?;

        let previous_completed = previous
            .and_then(|(ciphertext, nonce)| match (ciphertext, nonce) {
                (Some(ciphertext), Some(nonce)) => decrypt_level_progress(&ciphertext, &nonce).ok(),
                _ => None,
            })
            .and_then(|state| state.completed_at)
            .is_some();

        if !previous_completed {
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
                    row.get::<_, Option<Vec<u8>>>(1)?,
                    row.get::<_, Option<Vec<u8>>>(2)?,
                ))
            },
        )
        .optional()
        .map_err(|e| e.to_string())?;

    let (image_name, ciphertext, nonce) = current.ok_or("Level not found")?;
    let state = match (ciphertext, nonce) {
        (Some(ciphertext), Some(nonce)) => {
            decrypt_level_progress(&ciphertext, &nonce).unwrap_or_default()
        }
        _ => LevelProgress::default(),
    };

    let next = LevelProgress {
        best_wpm: state.best_wpm.max(wpm),
        best_accuracy: state.best_accuracy.max(accuracy),
        attempts: state.attempts + 1,
        completed_at: state.completed_at.or_else(|| {
            if passed {
                Some(created_at.clone())
            } else {
                None
            }
        }),
    };
    let (progress, nonce) = encrypt_level_progress(&next).map_err(|e| e.to_string())?;

    tx.execute(
        "UPDATE levels
         SET best_wpm = ?2,
             best_accuracy = ?3,
             attempts = ?4,
             completed_at = ?5,
             progress = ?6,
             nonce = ?7
         WHERE level = ?1",
        params![
            level,
            next.best_wpm,
            next.best_accuracy,
            next.attempts,
            next.completed_at.clone(),
            progress,
            nonce
        ],
    )
    .map_err(|e| e.to_string())?;

    tx.execute(
        "INSERT INTO level_attempts (level, wpm, accuracy, passed, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![level, wpm, accuracy, passed as i64, created_at],
    )
    .map_err(|e| e.to_string())?;

    let record = LevelRecord {
        level,
        image_name,
        best_wpm: next.best_wpm,
        best_accuracy: next.best_accuracy,
        attempts: next.attempts,
        completed_at: next.completed_at,
    };

    tx.commit().map_err(|e| e.to_string())?;
    Ok(record)
}

#[tauri::command]
fn get_setting(state: State<'_, AppState>, key: String) -> Result<Option<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT value FROM settings WHERE key = ?1")
        .map_err(|e| e.to_string())?;
    let value = stmt
        .query_row(params![key], |row| row.get::<_, String>(0))
        .ok();
    Ok(value)
}

#[tauri::command]
fn set_setting(state: State<'_, AppState>, key: String, value: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )
    .map_err(|e| e.to_string())?;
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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let conn = Connection::open(data_dir.join("typingzone.db"))?;
            init_db(&conn)?;
            app.manage(AppState {
                db: Mutex::new(conn),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_words,
            get_quote,
            get_quote_count,
            import_gutenberg_quotes,
            save_result,
            get_history,
            delete_result,
            clear_history,
            get_stats,
            get_levels,
            save_level_attempt,
            get_setting,
            set_setting,
            get_all_settings
        ])
        .run(tauri::generate_context!())
        .expect("error while running TypingZone");
}
