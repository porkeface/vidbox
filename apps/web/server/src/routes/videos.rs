use axum::{
    extract::{Path, Query, State},
    Json,
};
use serde::Deserialize;
use sqlx::SqlitePool;

use crate::error::AppError;
use crate::source::alist::AlistAdapter;
use crate::source::emby::EmbyAdapter;
use crate::source::maccms::MacCMSAdapter;
use crate::source::traits::{PaginatedResult, SourceAdapter, SourceConfig, VideoItem, VideoDetail, Category};

#[derive(Deserialize)]
pub struct VideoListQuery {
    pub cat: Option<String>,
    pub page: Option<u32>,
}

#[derive(Deserialize)]
pub struct SearchQuery {
    pub q: String,
    pub page: Option<u32>,
}

async fn get_source_config(pool: &SqlitePool, source_id: &str) -> Result<SourceConfig, AppError> {
    let row: Option<String> = sqlx::query_scalar("SELECT config FROM sources WHERE id = ?")
        .bind(source_id)
        .fetch_optional(pool)
        .await?;

    let config_str = row.ok_or_else(|| AppError::NotFound(format!("Source {} not found", source_id)))?;
    serde_json::from_str(&config_str).map_err(|e| AppError::Internal(e.to_string()))
}

fn get_adapter(config: &SourceConfig) -> Box<dyn SourceAdapter> {
    match config {
        SourceConfig::MacCMS { .. } => Box::new(MacCMSAdapter::new()),
        SourceConfig::Emby { .. } | SourceConfig::Jellyfin { .. } => Box::new(EmbyAdapter::new()),
        SourceConfig::Alist { .. } => Box::new(AlistAdapter::new()),
        _ => Box::new(MacCMSAdapter::new()),
    }
}

pub async fn get_categories(
    State(pool): State<SqlitePool>,
    Path(source_id): Path<String>,
) -> Result<Json<Vec<Category>>, AppError> {
    let config = get_source_config(&pool, &source_id).await?;
    let adapter = get_adapter(&config);
    let categories = adapter.get_categories(&config).await?;
    Ok(Json(categories))
}

pub async fn get_video_list(
    State(pool): State<SqlitePool>,
    Path(source_id): Path<String>,
    Query(query): Query<VideoListQuery>,
) -> Result<Json<PaginatedResult<VideoItem>>, AppError> {
    let config = get_source_config(&pool, &source_id).await?;
    let adapter = get_adapter(&config);
    let cat_id = query.cat.as_deref().unwrap_or("");
    let page = query.page.unwrap_or(1);
    let result = adapter.get_video_list(&config, cat_id, page).await?;
    Ok(Json(result))
}

pub async fn search_videos(
    State(pool): State<SqlitePool>,
    Path(source_id): Path<String>,
    Query(query): Query<SearchQuery>,
) -> Result<Json<PaginatedResult<VideoItem>>, AppError> {
    let config = get_source_config(&pool, &source_id).await?;
    let adapter = get_adapter(&config);
    let page = query.page.unwrap_or(1);
    let result = adapter.search(&config, &query.q, page).await?;
    Ok(Json(result))
}

pub async fn get_video_detail(
    State(pool): State<SqlitePool>,
    Path((source_id, video_id)): Path<(String, String)>,
) -> Result<Json<VideoDetail>, AppError> {
    let config = get_source_config(&pool, &source_id).await?;
    let adapter = get_adapter(&config);
    let detail = adapter.get_video_detail(&config, &video_id).await?;
    Ok(Json(detail))
}
