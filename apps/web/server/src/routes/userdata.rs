use axum::{
    extract::{Path, State},
    Json,
};
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use uuid::Uuid;

use crate::error::AppError;

// ---------------------------------------------------------------------------
// Favorites
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct FavoriteResponse {
    pub id: String,
    pub source_id: String,
    pub video_id: String,
    pub title: String,
    pub cover_url: Option<String>,
    pub video_type: Option<String>,
    pub added_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct AddFavoriteRequest {
    pub source_id: String,
    pub video_id: String,
    pub title: String,
    pub cover_url: Option<String>,
    pub video_type: Option<String>,
}

/// GET /favorites - list all favorites ordered by added_at DESC
pub async fn list_favorites(
    State(pool): State<SqlitePool>,
) -> Result<Json<Vec<FavoriteResponse>>, AppError> {
    let rows: Vec<FavoriteResponse> = sqlx::query_as(
        "SELECT id, source_id, video_id, title, cover_url, video_type, added_at \
         FROM favorites ORDER BY added_at DESC",
    )
    .fetch_all(&pool)
    .await?;

    Ok(Json(rows))
}

/// POST /favorites - add a favorite
pub async fn add_favorite(
    State(pool): State<SqlitePool>,
    Json(req): Json<AddFavoriteRequest>,
) -> Result<Json<FavoriteResponse>, AppError> {
    let id = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().timestamp();

    sqlx::query(
        "INSERT INTO favorites (id, source_id, video_id, title, cover_url, video_type, added_at) \
         VALUES (?, ?, ?, ?, ?, ?, ?) \
         ON CONFLICT(source_id, video_id) DO UPDATE SET \
         title=excluded.title, cover_url=excluded.cover_url, \
         video_type=excluded.video_type, added_at=excluded.added_at",
    )
    .bind(&id)
    .bind(&req.source_id)
    .bind(&req.video_id)
    .bind(&req.title)
    .bind(&req.cover_url)
    .bind(&req.video_type)
    .bind(now)
    .execute(&pool)
    .await?;

    Ok(Json(FavoriteResponse {
        id,
        source_id: req.source_id,
        video_id: req.video_id,
        title: req.title,
        cover_url: req.cover_url,
        video_type: req.video_type,
        added_at: now,
    }))
}

/// DELETE /favorites/{id} - remove a favorite (idempotent)
pub async fn remove_favorite(
    State(pool): State<SqlitePool>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    sqlx::query("DELETE FROM favorites WHERE id = ?")
        .bind(&id)
        .execute(&pool)
        .await?;

    Ok(Json(serde_json::json!({ "ok": true })))
}

// ---------------------------------------------------------------------------
// Watch History
// ---------------------------------------------------------------------------

#[derive(Debug, Serialize, sqlx::FromRow)]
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

/// GET /history - list all history ordered by watched_at DESC, limit 100
pub async fn list_history(
    State(pool): State<SqlitePool>,
) -> Result<Json<Vec<HistoryResponse>>, AppError> {
    let rows: Vec<HistoryResponse> = sqlx::query_as(
        "SELECT id, source_id, video_id, title, cover_url, episode_name, episode_index, \
         play_position, duration, watched_at \
         FROM watch_history ORDER BY watched_at DESC LIMIT 100",
    )
    .fetch_all(&pool)
    .await?;

    Ok(Json(rows))
}

/// POST /history - upsert a history entry
pub async fn upsert_history(
    State(pool): State<SqlitePool>,
    Json(req): Json<UpsertHistoryRequest>,
) -> Result<Json<HistoryResponse>, AppError> {
    let now = chrono::Utc::now().timestamp();
    // Use COALESCE on episode_index so NULL values match in the UNIQUE constraint
    let ep_idx = req.episode_index.unwrap_or(-1);

    // First try to find existing row
    let existing: Option<HistoryResponse> = sqlx::query_as(
        "SELECT id, source_id, video_id, title, cover_url, episode_name, episode_index, \
         play_position, duration, watched_at \
         FROM watch_history WHERE source_id = ? AND video_id = ? AND COALESCE(episode_index, -1) = ?",
    )
    .bind(&req.source_id)
    .bind(&req.video_id)
    .bind(ep_idx)
    .fetch_optional(&pool)
    .await?;

    let id = if let Some(ref row) = existing {
        // Update existing row
        sqlx::query(
            "UPDATE watch_history SET title=?, cover_url=?, episode_name=?, episode_index=?, \
             play_position=?, duration=?, watched_at=? WHERE id=?",
        )
        .bind(&req.title)
        .bind(&req.cover_url)
        .bind(&req.episode_name)
        .bind(&req.episode_index)
        .bind(req.play_position)
        .bind(req.duration)
        .bind(now)
        .bind(&row.id)
        .execute(&pool)
        .await?;
        row.id.clone()
    } else {
        // Insert new row — use ep_idx sentinel (-1 for None) to ensure
        // UNIQUE constraint works correctly with NULL episode_index
        let new_id = Uuid::new_v4().to_string();
        sqlx::query(
            "INSERT INTO watch_history \
             (id, source_id, video_id, title, cover_url, episode_name, episode_index, play_position, duration, watched_at) \
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(&new_id)
        .bind(&req.source_id)
        .bind(&req.video_id)
        .bind(&req.title)
        .bind(&req.cover_url)
        .bind(&req.episode_name)
        .bind(ep_idx)
        .bind(req.play_position)
        .bind(req.duration)
        .bind(now)
        .execute(&pool)
        .await?;
        new_id
    };

    Ok(Json(HistoryResponse {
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
    }))
}

/// DELETE /history/{id} - delete a history entry (idempotent)
pub async fn delete_history(
    State(pool): State<SqlitePool>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    sqlx::query("DELETE FROM watch_history WHERE id = ?")
        .bind(&id)
        .execute(&pool)
        .await?;

    Ok(Json(serde_json::json!({ "ok": true })))
}

/// DELETE /history - clear all history
pub async fn clear_history(
    State(pool): State<SqlitePool>,
) -> Result<Json<serde_json::Value>, AppError> {
    sqlx::query("DELETE FROM watch_history")
        .execute(&pool)
        .await?;

    Ok(Json(serde_json::json!({ "ok": true })))
}

#[derive(Debug, Deserialize)]
pub struct VerifyKeyRequest {
    pub key: String,
}

pub async fn verify_download_key(
    Json(req): Json<VerifyKeyRequest>,
) -> Result<Json<serde_json::Value>, AppError> {
    let expected_key = std::env::var("DOWNLOAD_KEY").unwrap_or_default();
    if expected_key.is_empty() {
        return Err(AppError::BadRequest(
            "DOWNLOAD_KEY not configured".to_string(),
        ));
    }
    // Constant-time comparison to prevent timing side-channel
    let is_valid = req.key.len() == expected_key.len()
        && req
            .key
            .bytes()
            .zip(expected_key.bytes())
            .fold(0u8, |acc, (a, b)| acc | (a ^ b))
            == 0;
    Ok(Json(serde_json::json!({ "valid": is_valid })))
}
