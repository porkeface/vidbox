use axum::{
    extract::{Path, State},
    Json,
};
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use uuid::Uuid;

use crate::error::AppError;
use crate::source::traits::SourceConfig;

#[derive(Debug, Serialize, sqlx::FromRow)]
pub struct SourceRow {
    pub id: String,
    pub name: String,
    pub source_type: String,
    pub enabled: bool,
    pub sort_order: i32,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Serialize)]
pub struct SourceResponse {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub source_type: String,
    pub enabled: bool,
    pub sort_order: i32,
    pub created_at: i64,
    pub updated_at: i64,
}

impl From<SourceRow> for SourceResponse {
    fn from(row: SourceRow) -> Self {
        Self {
            id: row.id,
            name: row.name,
            source_type: row.source_type,
            enabled: row.enabled,
            sort_order: row.sort_order,
            created_at: row.created_at,
            updated_at: row.updated_at,
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct CreateSourceRequest {
    pub name: String,
    pub config: SourceConfig,
}

#[derive(Debug, Deserialize)]
pub struct UpdateSourceRequest {
    pub name: Option<String>,
    pub config: Option<SourceConfig>,
    pub enabled: Option<bool>,
}

fn source_type_str(config: &SourceConfig) -> &str {
    match config {
        SourceConfig::MacCMS { .. } => "maccms",
        SourceConfig::Emby { .. } => "emby",
        SourceConfig::Jellyfin { .. } => "jellyfin",
        SourceConfig::Alist { .. } => "alist",
        SourceConfig::WebDAV { .. } => "webdav",
        SourceConfig::SMB { .. } => "smb",
        SourceConfig::Local { .. } => "local",
    }
}

pub async fn list_sources(
    State(pool): State<SqlitePool>,
) -> Result<Json<Vec<SourceResponse>>, AppError> {
    let rows: Vec<SourceRow> = sqlx::query_as(
        "SELECT id, name, type as source_type, enabled, sort_order, created_at, updated_at FROM sources ORDER BY sort_order",
    )
    .fetch_all(&pool)
    .await?;

    let response: Vec<SourceResponse> = rows.into_iter().map(SourceResponse::from).collect();
    Ok(Json(response))
}

pub async fn create_source(
    State(pool): State<SqlitePool>,
    Json(req): Json<CreateSourceRequest>,
) -> Result<Json<SourceResponse>, AppError> {
    let id = Uuid::new_v4().to_string();
    let config_json =
        serde_json::to_string(&req.config).map_err(|e| AppError::BadRequest(e.to_string()))?;
    let source_type = source_type_str(&req.config);
    let now = chrono::Utc::now().timestamp();

    sqlx::query(
        "INSERT INTO sources (id, name, type, config, enabled, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 0, ?, ?)",
    )
    .bind(&id)
    .bind(&req.name)
    .bind(source_type)
    .bind(&config_json)
    .bind(now)
    .bind(now)
    .execute(&pool)
    .await?;

    Ok(Json(SourceResponse {
        id,
        name: req.name,
        source_type: source_type.to_string(),
        enabled: true,
        sort_order: 0,
        created_at: now,
        updated_at: now,
    }))
}

pub async fn get_source(
    State(pool): State<SqlitePool>,
    Path(id): Path<String>,
) -> Result<Json<SourceResponse>, AppError> {
    let row: Option<SourceRow> = sqlx::query_as(
        "SELECT id, name, type as source_type, enabled, sort_order, created_at, updated_at FROM sources WHERE id = ?",
    )
    .bind(&id)
    .fetch_optional(&pool)
    .await?;

    match row {
        Some(row) => Ok(Json(SourceResponse::from(row))),
        None => Err(AppError::NotFound(format!("Source {} not found", id))),
    }
}

pub async fn update_source(
    State(pool): State<SqlitePool>,
    Path(id): Path<String>,
    Json(req): Json<UpdateSourceRequest>,
) -> Result<Json<SourceResponse>, AppError> {
    // Fetch existing source
    let existing: Option<SourceRow> = sqlx::query_as(
        "SELECT id, name, type as source_type, enabled, sort_order, created_at, updated_at FROM sources WHERE id = ?",
    )
    .bind(&id)
    .fetch_optional(&pool)
    .await?;

    let existing = existing.ok_or_else(|| AppError::NotFound(format!("Source {} not found", id)))?;

    let now = chrono::Utc::now().timestamp();
    let new_name = req.name.unwrap_or(existing.name);
    let new_enabled = req.enabled.unwrap_or(existing.enabled);
    let (new_type, new_config_json) = if let Some(config) = req.config {
        let t = source_type_str(&config);
        let j = serde_json::to_string(&config)
            .map_err(|e| AppError::BadRequest(e.to_string()))?;
        (t.to_string(), j)
    } else {
        // Re-read config from DB for type preservation
        let config_text: String =
            sqlx::query_scalar("SELECT config FROM sources WHERE id = ?")
                .bind(&id)
                .fetch_one(&pool)
                .await?;
        (existing.source_type, config_text)
    };

    sqlx::query(
        "UPDATE sources SET name = ?, type = ?, config = ?, enabled = ?, updated_at = ? WHERE id = ?",
    )
    .bind(&new_name)
    .bind(&new_type)
    .bind(&new_config_json)
    .bind(new_enabled)
    .bind(now)
    .bind(&id)
    .execute(&pool)
    .await?;

    Ok(Json(SourceResponse {
        id,
        name: new_name,
        source_type: new_type,
        enabled: new_enabled,
        sort_order: existing.sort_order,
        created_at: existing.created_at,
        updated_at: now,
    }))
}

pub async fn delete_source(
    State(pool): State<SqlitePool>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, AppError> {
    let result = sqlx::query("DELETE FROM sources WHERE id = ?")
        .bind(&id)
        .execute(&pool)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("Source {} not found", id)));
    }

    Ok(Json(serde_json::json!({ "ok": true })))
}
