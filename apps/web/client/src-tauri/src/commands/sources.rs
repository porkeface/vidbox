use rusqlite::params;
use serde::Serialize;
use uuid::Uuid;

use crate::db::AppState;
use crate::error::CommandError;
use crate::source::traits::SourceConfig;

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

#[tauri::command]
pub fn list_sources(state: tauri::State<'_, AppState>) -> Result<Vec<SourceResponse>, CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    let mut stmt = conn.prepare(
        "SELECT id, name, type, enabled, sort_order, created_at, updated_at FROM sources ORDER BY sort_order",
    )?;

    let rows = stmt.query_map([], |row| {
        Ok(SourceResponse {
            id: row.get(0)?,
            name: row.get(1)?,
            source_type: row.get(2)?,
            enabled: row.get::<_, i32>(3)? != 0,
            sort_order: row.get(4)?,
            created_at: row.get(5)?,
            updated_at: row.get(6)?,
        })
    })?;

    let mut result = Vec::new();
    for row in rows {
        result.push(row?);
    }
    Ok(result)
}

#[tauri::command]
pub fn create_source(
    state: tauri::State<'_, AppState>,
    name: String,
    config: SourceConfig,
) -> Result<SourceResponse, CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    let id = Uuid::new_v4().to_string();
    let config_json =
        serde_json::to_string(&config).map_err(|e| CommandError::BadRequest(e.to_string()))?;
    let source_type = source_type_str(&config);
    let now = chrono::Utc::now().timestamp();

    conn.execute(
        "INSERT INTO sources (id, name, type, config, enabled, sort_order, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, 1, 0, ?5, ?6)",
        params![id, name, source_type, config_json, now, now],
    )?;

    Ok(SourceResponse {
        id,
        name,
        source_type: source_type.to_string(),
        enabled: true,
        sort_order: 0,
        created_at: now,
        updated_at: now,
    })
}

#[tauri::command]
pub fn get_source(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<SourceResponse, CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    let mut stmt = conn.prepare(
        "SELECT id, name, type, enabled, sort_order, created_at, updated_at FROM sources WHERE id = ?1",
    )?;

    let mut rows = stmt.query_map(params![id], |row| {
        Ok(SourceResponse {
            id: row.get(0)?,
            name: row.get(1)?,
            source_type: row.get(2)?,
            enabled: row.get::<_, i32>(3)? != 0,
            sort_order: row.get(4)?,
            created_at: row.get(5)?,
            updated_at: row.get(6)?,
        })
    })?;

    match rows.next() {
        Some(row) => Ok(row?),
        None => Err(CommandError::NotFound(format!("Source {} not found", id))),
    }
}

#[tauri::command]
pub fn update_source(
    state: tauri::State<'_, AppState>,
    id: String,
    name: Option<String>,
    config: Option<SourceConfig>,
    enabled: Option<bool>,
) -> Result<SourceResponse, CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;

    // Fetch existing source
    let mut stmt = conn.prepare(
        "SELECT id, name, type, enabled, sort_order, created_at, updated_at FROM sources WHERE id = ?1",
    )?;

    let existing: Option<SourceResponse> = stmt
        .query_map(params![id], |row| {
            Ok(SourceResponse {
                id: row.get(0)?,
                name: row.get(1)?,
                source_type: row.get(2)?,
                enabled: row.get::<_, i32>(3)? != 0,
                sort_order: row.get(4)?,
                created_at: row.get(5)?,
                updated_at: row.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?
        .into_iter()
        .next();

    let existing = existing.ok_or_else(|| CommandError::NotFound(format!("Source {} not found", id)))?;

    let now = chrono::Utc::now().timestamp();
    let new_name = name.unwrap_or(existing.name);
    let new_enabled = enabled.unwrap_or(existing.enabled);
    let (new_type, new_config_json) = if let Some(config) = config {
        let t = source_type_str(&config);
        let j = serde_json::to_string(&config).map_err(|e| CommandError::BadRequest(e.to_string()))?;
        (t.to_string(), j)
    } else {
        // Re-read config from DB for type preservation
        let config_text: String = conn.query_row(
            "SELECT config FROM sources WHERE id = ?1",
            params![id],
            |row| row.get(0),
        )?;
        (existing.source_type, config_text)
    };

    conn.execute(
        "UPDATE sources SET name = ?1, type = ?2, config = ?3, enabled = ?4, updated_at = ?5 WHERE id = ?6",
        params![new_name, new_type, new_config_json, new_enabled as i32, now, id],
    )?;

    Ok(SourceResponse {
        id,
        name: new_name,
        source_type: new_type,
        enabled: new_enabled,
        sort_order: existing.sort_order,
        created_at: existing.created_at,
        updated_at: now,
    })
}

#[tauri::command]
pub fn delete_source(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<(), CommandError> {
    let conn = state.conn.lock().map_err(|e| CommandError::Internal(e.to_string()))?;
    let rows_affected = conn.execute("DELETE FROM sources WHERE id = ?1", params![id])?;

    if rows_affected == 0 {
        return Err(CommandError::NotFound(format!("Source {} not found", id)));
    }

    Ok(())
}
