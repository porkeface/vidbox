use std::path::Path;

pub struct AppState {
    pub conn: std::sync::Mutex<rusqlite::Connection>,
}

const MIGRATION_001: &str = r#"
CREATE TABLE IF NOT EXISTS sources (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL,
    config      TEXT NOT NULL,
    enabled     INTEGER NOT NULL DEFAULT 1,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
    id          TEXT PRIMARY KEY,
    source_id   TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    video_id    TEXT NOT NULL,
    title       TEXT NOT NULL,
    cover_url   TEXT,
    video_type  TEXT,
    added_at    INTEGER NOT NULL,
    UNIQUE(source_id, video_id)
);

CREATE TABLE IF NOT EXISTS watch_history (
    id            TEXT PRIMARY KEY,
    source_id     TEXT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    video_id      TEXT NOT NULL,
    title         TEXT NOT NULL,
    cover_url     TEXT,
    episode_name  TEXT,
    episode_index INTEGER,
    play_position REAL NOT NULL DEFAULT 0,
    duration      REAL,
    watched_at    INTEGER NOT NULL,
    UNIQUE(source_id, video_id, episode_index)
);

CREATE TABLE IF NOT EXISTS downloads (
    id            TEXT PRIMARY KEY,
    url           TEXT NOT NULL,
    title         TEXT NOT NULL,
    episode_name  TEXT NOT NULL,
    status        TEXT NOT NULL,
    progress      REAL NOT NULL DEFAULT 0.0,
    speed         TEXT,
    error_message TEXT,
    file_path     TEXT,
    created_at    INTEGER NOT NULL,
    updated_at    INTEGER NOT NULL
);
"#;

const MIGRATION_002: &str = r#"
ALTER TABLE downloads ADD COLUMN quality TEXT NOT NULL DEFAULT 'auto';
"#;

pub fn init_database(db_path: &Path) -> Result<rusqlite::Connection, rusqlite::Error> {
    let conn = rusqlite::Connection::open(db_path)?;

    // Enable WAL mode and foreign keys
    conn.execute_batch("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;")?;

    // Run migrations
    conn.execute_batch(MIGRATION_001)?;

    // Migration 002: add quality column (ignore error if already exists)
    let _ = conn.execute_batch(MIGRATION_002);

    // Seed default sources if none exist
    let count: i64 =
        conn.query_row("SELECT COUNT(*) FROM sources", [], |row| row.get(0))?;
    if count == 0 {
        seed_default_sources(&conn)?;
    }

    Ok(conn)
}

fn seed_default_sources(conn: &rusqlite::Connection) -> Result<(), rusqlite::Error> {
    let now = chrono::Utc::now().timestamp();

    let defaults: Vec<(&str, &str, &str, i32)> = vec![
        (
            "default-bfzy",
            "暴风采集",
            r#"{"type":"maccms","base_url":"https://bfzyapi.com/api.php/provide/vod/"}"#,
            0,
        ),
        (
            "default-lziapi",
            "量子采集",
            r#"{"type":"maccms","base_url":"https://cj.lziapi.com/api.php/provide/vod/"}"#,
            1,
        ),
        (
            "default-ffzyapi",
            "非凡采集",
            r#"{"type":"maccms","base_url":"https://api.ffzyapi.com/api.php/provide/vod/"}"#,
            2,
        ),
        (
            "default-hnzyapi",
            "红牛采集",
            r#"{"type":"maccms","base_url":"https://www.hnzyapi.com/api.php/provide/vod/"}"#,
            3,
        ),
        (
            "default-kczyapi",
            "快车采集",
            r#"{"type":"maccms","base_url":"https://caiji.kczyapi.com/api.php/provide/vod/"}"#,
            4,
        ),
        (
            "default-jyzyapi",
            "金鹰采集",
            r#"{"type":"maccms","base_url":"https://jyzyapi.com/api.php/provide/vod/"}"#,
            5,
        ),
        (
            "default-wolongzyw",
            "卧龙采集",
            r#"{"type":"maccms","base_url":"https://collect.wolongzyw.com/api.php/provide/vod/"}"#,
            6,
        ),
    ];

    for (id, name, config, sort_order) in defaults {
        conn.execute(
            "INSERT OR IGNORE INTO sources (id, name, type, config, enabled, sort_order, created_at, updated_at)
             VALUES (?1, ?2, 'maccms', ?3, 1, ?4, ?5, ?5)",
            rusqlite::params![id, name, config, sort_order, now],
        )?;
    }

    Ok(())
}
