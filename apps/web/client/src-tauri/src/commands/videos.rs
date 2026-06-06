use crate::db::AppState;
use crate::error::CommandError;
use crate::source::alist::AlistAdapter;
use crate::source::emby::EmbyAdapter;
use crate::source::maccms::MacCMSAdapter;
use crate::source::traits::{
    Category, PaginatedResult, SourceAdapter, SourceConfig, VideoDetail, VideoItem,
};

fn get_source_config(conn: &rusqlite::Connection, source_id: &str) -> Result<SourceConfig, CommandError> {
    let config_str: String = conn
        .query_row(
            "SELECT config FROM sources WHERE id = ?1",
            rusqlite::params![source_id],
            |row| row.get(0),
        )
        .map_err(|_| CommandError::NotFound(format!("Source {} not found", source_id)))?;

    serde_json::from_str(&config_str).map_err(|e| CommandError::Internal(e.to_string()))
}

fn get_adapter(config: &SourceConfig) -> Box<dyn SourceAdapter> {
    match config {
        SourceConfig::MacCMS { .. } => Box::new(MacCMSAdapter::new()),
        SourceConfig::Emby { .. } | SourceConfig::Jellyfin { .. } => Box::new(EmbyAdapter::new()),
        SourceConfig::Alist { .. } => Box::new(AlistAdapter::new()),
        _ => Box::new(MacCMSAdapter::new()),
    }
}

#[tauri::command]
pub async fn get_video_categories(
    state: tauri::State<'_, AppState>,
    source_id: String,
) -> Result<Vec<Category>, CommandError> {
    let config = {
        let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
        get_source_config(&conn, &source_id)?
    };
    let adapter = get_adapter(&config);
    let categories = adapter
        .get_categories(&config)
        .await
        .map_err(|e| CommandError::Source(e.to_string()))?;
    Ok(categories)
}

#[tauri::command]
pub async fn get_video_list(
    state: tauri::State<'_, AppState>,
    source_id: String,
    cat: Option<String>,
    page: Option<u32>,
) -> Result<PaginatedResult<VideoItem>, CommandError> {
    let config = {
        let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
        get_source_config(&conn, &source_id)?
    };
    let adapter = get_adapter(&config);
    let cat_id = cat.as_deref().unwrap_or("");
    let page = page.unwrap_or(1);
    let result = adapter
        .get_video_list(&config, cat_id, page)
        .await
        .map_err(|e| CommandError::Source(e.to_string()))?;
    Ok(result)
}

#[tauri::command]
pub async fn search_videos(
    state: tauri::State<'_, AppState>,
    source_id: String,
    q: String,
    page: Option<u32>,
) -> Result<PaginatedResult<VideoItem>, CommandError> {
    let config = {
        let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
        get_source_config(&conn, &source_id)?
    };
    let adapter = get_adapter(&config);
    let page = page.unwrap_or(1);
    let result = adapter
        .search(&config, &q, page)
        .await
        .map_err(|e| CommandError::Source(e.to_string()))?;
    Ok(result)
}

#[tauri::command]
pub async fn get_video_detail(
    state: tauri::State<'_, AppState>,
    source_id: String,
    video_id: String,
) -> Result<VideoDetail, CommandError> {
    let config = {
        let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
        get_source_config(&conn, &source_id)?
    };
    let adapter = get_adapter(&config);
    let detail = adapter
        .get_video_detail(&config, &video_id)
        .await
        .map_err(|e| CommandError::Source(e.to_string()))?;
    Ok(detail)
}
