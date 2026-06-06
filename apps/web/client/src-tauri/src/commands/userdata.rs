use rusqlite::params;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::db::AppState;
use crate::error::CommandError;

// ---------------------------------------------------------------------------
// Favorites
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FavoriteResponse {
    pub id: String,
    pub source_id: String,
    pub video_id: String,
    pub title: String,
    pub cover_url: Option<String>,
    pub video_type: Option<String>,
    pub added_at: i64,
}

#[tauri::command]
pub fn list_favorites(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<FavoriteResponse>, CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    let mut stmt = conn.prepare(
        "SELECT id, source_id, video_id, title, cover_url, video_type, added_at \
         FROM favorites ORDER BY added_at DESC",
    )?;

    let rows = stmt.query_map([], |row| {
        Ok(FavoriteResponse {
            id: row.get(0)?,
            source_id: row.get(1)?,
            video_id: row.get(2)?,
            title: row.get(3)?,
            cover_url: row.get(4)?,
            video_type: row.get(5)?,
            added_at: row.get(6)?,
        })
    })?;

    let mut result = Vec::new();
    for row in rows {
        result.push(row?);
    }
    Ok(result)
}

#[tauri::command]
pub fn add_favorite(
    state: tauri::State<'_, AppState>,
    source_id: String,
    video_id: String,
    title: String,
    cover_url: Option<String>,
    video_type: Option<String>,
) -> Result<FavoriteResponse, CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().timestamp();

    conn.execute(
        "INSERT INTO favorites (id, source_id, video_id, title, cover_url, video_type, added_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) \
         ON CONFLICT(source_id, video_id) DO UPDATE SET \
         title=excluded.title, cover_url=excluded.cover_url, \
         video_type=excluded.video_type, added_at=excluded.added_at",
        params![id, source_id, video_id, title, cover_url, video_type, now],
    )?;

    Ok(FavoriteResponse {
        id,
        source_id,
        video_id,
        title,
        cover_url,
        video_type,
        added_at: now,
    })
}

#[tauri::command]
pub fn remove_favorite(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<(), CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    conn.execute("DELETE FROM favorites WHERE id = ?1", params![id])?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Watch History
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryResponse {
    pub id: String,
    pub source_id: String,
    pub video_id: String,
    pub title: String,
    pub cover_url: Option<String>,
    pub episode_name: Option<String>,
    pub episode_index: Option<i32>,
    pub play_position: f64,
    pub duration: Option<f64>,
    pub watched_at: i64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertHistoryRequest {
    pub source_id: String,
    pub video_id: String,
    pub title: String,
    pub cover_url: Option<String>,
    pub episode_name: Option<String>,
    pub episode_index: Option<i32>,
    pub play_position: f64,
    pub duration: Option<f64>,
}

#[tauri::command]
pub fn list_history(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<HistoryResponse>, CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    let mut stmt = conn.prepare(
        "SELECT id, source_id, video_id, title, cover_url, episode_name, episode_index, \
         play_position, duration, watched_at \
         FROM watch_history ORDER BY watched_at DESC LIMIT 100",
    )?;

    let rows = stmt.query_map([], |row| {
        Ok(HistoryResponse {
            id: row.get(0)?,
            source_id: row.get(1)?,
            video_id: row.get(2)?,
            title: row.get(3)?,
            cover_url: row.get(4)?,
            episode_name: row.get(5)?,
            episode_index: row.get(6)?,
            play_position: row.get(7)?,
            duration: row.get(8)?,
            watched_at: row.get(9)?,
        })
    })?;

    let mut result = Vec::new();
    for row in rows {
        result.push(row?);
    }
    Ok(result)
}

#[tauri::command]
pub fn upsert_history(
    state: tauri::State<'_, AppState>,
    req: UpsertHistoryRequest,
) -> Result<HistoryResponse, CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    let now = chrono::Utc::now().timestamp();
    let ep_idx = req.episode_index.unwrap_or(-1);

    // First try to find existing row
    let existing: Option<HistoryResponse> = {
        let mut stmt = conn.prepare(
            "SELECT id, source_id, video_id, title, cover_url, episode_name, episode_index, \
             play_position, duration, watched_at \
             FROM watch_history WHERE source_id = ?1 AND video_id = ?2 AND COALESCE(episode_index, -1) = ?3",
        )?;
        let mut rows = stmt.query_map(params![req.source_id, req.video_id, ep_idx], |row| {
            Ok(HistoryResponse {
                id: row.get(0)?,
                source_id: row.get(1)?,
                video_id: row.get(2)?,
                title: row.get(3)?,
                cover_url: row.get(4)?,
                episode_name: row.get(5)?,
                episode_index: row.get(6)?,
                play_position: row.get(7)?,
                duration: row.get(8)?,
                watched_at: row.get(9)?,
            })
        })?;
        rows.next().transpose()?
    };

    let id = if let Some(ref row) = existing {
        // Update existing row
        conn.execute(
            "UPDATE watch_history SET title=?1, cover_url=?2, episode_name=?3, episode_index=?4, \
             play_position=?5, duration=?6, watched_at=?7 WHERE id=?8",
            params![
                req.title,
                req.cover_url,
                req.episode_name,
                req.episode_index,
                req.play_position,
                req.duration,
                now,
                row.id,
            ],
        )?;
        row.id.clone()
    } else {
        // Insert new row
        let new_id = Uuid::new_v4().to_string();
        conn.execute(
            "INSERT INTO watch_history \
             (id, source_id, video_id, title, cover_url, episode_name, episode_index, play_position, duration, watched_at) \
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                new_id,
                req.source_id,
                req.video_id,
                req.title,
                req.cover_url,
                req.episode_name,
                req.episode_index,
                req.play_position,
                req.duration,
                now,
            ],
        )?;
        new_id
    };

    Ok(HistoryResponse {
        id,
        source_id: req.source_id,
        video_id: req.video_id,
        title: req.title,
        cover_url: req.cover_url,
        episode_name: req.episode_name,
        episode_index: req.episode_index,
        play_position: req.play_position,
        duration: req.duration,
        watched_at: now,
    })
}

#[tauri::command]
pub fn delete_history(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<(), CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    conn.execute("DELETE FROM watch_history WHERE id = ?1", params![id])?;
    Ok(())
}

#[tauri::command]
pub fn clear_history(state: tauri::State<'_, AppState>) -> Result<(), CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    conn.execute("DELETE FROM watch_history", [])?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn verify_download_key(key: String) -> Result<serde_json::Value, CommandError> {
    let expected_key = "vidbox666";
    let is_valid = key == expected_key;
    Ok(serde_json::json!({ "valid": is_valid }))
}
