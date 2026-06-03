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
