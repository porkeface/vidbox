use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::net::IpAddr;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock};
use tauri::{Emitter, Manager};
use tokio::sync::RwLock;
use uuid::Uuid;

use crate::db::AppState;
use crate::error::CommandError;

/// Get the ffmpeg binary path. On Android, use the cached copy extracted by MainActivity.
fn get_ffmpeg_path(app: &tauri::AppHandle) -> PathBuf {
    #[cfg(target_os = "android")]
    {
        let cache_dir = app.path().app_cache_dir().expect("failed to get cache dir");
        let ffmpeg_path = cache_dir.join("ffmpeg");
        if ffmpeg_path.exists() {
            return ffmpeg_path;
        }
        // Fallback: try system ffmpeg
        tracing::warn!("ffmpeg not found at {:?}, falling back to system ffmpeg", ffmpeg_path);
        PathBuf::from("ffmpeg")
    }
    #[cfg(not(target_os = "android"))]
    {
        PathBuf::from("ffmpeg")
    }
}

/// Validate that a URL points to an external (non-private) host. Rejects SSRF attempts.
fn validate_external_url(url_str: &str) -> Result<url::Url, CommandError> {
    let parsed =
        url::Url::parse(url_str).map_err(|_| CommandError::BadRequest("Invalid URL".to_string()))?;

    let scheme = parsed.scheme();
    if scheme != "http" && scheme != "https" {
        return Err(CommandError::BadRequest(
            "Only HTTP/HTTPS URLs are allowed".to_string(),
        ));
    }

    let host_str = match parsed.host_str() {
        Some(h) => h,
        None => {
            return Err(CommandError::BadRequest(
                "URL has no host".to_string(),
            ))
        }
    };

    // Block localhost by name
    let blocked_hosts = ["localhost", "127.0.0.1", "::1", "0.0.0.0", "[::1]"];
    if blocked_hosts.contains(&host_str) {
        return Err(CommandError::BadRequest(
            "Internal URLs not allowed".to_string(),
        ));
    }

    // Block private/reserved IP ranges
    if let Ok(ip) = host_str.parse::<IpAddr>() {
        match ip {
            IpAddr::V4(v4) => {
                if v4.is_loopback()
                    || v4.is_private()
                    || v4.is_link_local()
                    || v4.is_broadcast()
                    || v4.is_unspecified()
                    || (v4.octets()[0] == 169 && v4.octets()[1] == 254)
                {
                    return Err(CommandError::BadRequest(
                        "Private/internal IP addresses not allowed".to_string(),
                    ));
                }
            }
            IpAddr::V6(v6) => {
                if v6.is_loopback() || v6.is_unspecified() {
                    return Err(CommandError::BadRequest(
                        "Private/internal IP addresses not allowed".to_string(),
                    ));
                }
            }
        }
    }

    Ok(parsed)
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DownloadTask {
    pub id: String,
    pub url: String,
    pub title: String,
    pub episode_name: String,
    pub status: String,
    pub progress: f64,
    pub speed: Option<String>,
    pub error_message: Option<String>,
    pub file_path: Option<String>,
    pub quality: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

fn row_to_download_task(row: &rusqlite::Row) -> rusqlite::Result<DownloadTask> {
    Ok(DownloadTask {
        id: row.get(0)?,
        url: row.get(1)?,
        title: row.get(2)?,
        episode_name: row.get(3)?,
        status: row.get(4)?,
        progress: row.get(5)?,
        speed: row.get(6)?,
        error_message: row.get(7)?,
        file_path: row.get(8)?,
        quality: row.get(9)?,
        created_at: row.get(10)?,
        updated_at: row.get(11)?,
    })
}

const DOWNLOAD_COLUMNS: &str =
    "id, url, title, episode_name, status, progress, speed, error_message, file_path, quality, created_at, updated_at";

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateDownloadRequest {
    pub url: String,
    pub title: String,
    pub episode_name: String,
    #[serde(default = "default_quality")]
    pub quality: String,
}

fn default_quality() -> String {
    "auto".to_string()
}

#[derive(Debug, Deserialize)]
pub struct ProbeRequest {
    pub url: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct QualityVariant {
    pub bandwidth: u64,
    pub resolution: Option<String>,
    pub label: String,
    pub url: String,
}

#[derive(Debug, Serialize)]
pub struct ProbeResponse {
    pub is_m3u8: bool,
    pub variants: Vec<QualityVariant>,
}

// Global map to keep track of active download cancellation flags
static ACTIVE_TASKS: OnceLock<Arc<RwLock<HashMap<String, Arc<AtomicBool>>>>> = OnceLock::new();

fn get_active_tasks() -> &'static Arc<RwLock<HashMap<String, Arc<AtomicBool>>>> {
    ACTIVE_TASKS.get_or_init(|| Arc::new(RwLock::new(HashMap::new())))
}

/// Get the downloads directory.
/// On Android, use app's external files dir (no permission needed).
/// On desktop, use app_data_dir/downloads.
fn get_downloads_dir(app_handle: &tauri::AppHandle) -> PathBuf {
    #[cfg(target_os = "android")]
    {
        // Use app's external files dir - no permission needed
        // /storage/emulated/0/Android/data/com.vidbox.app/files/downloads
        let base = app_handle
            .path()
            .app_data_dir()
            .expect("failed to get app data dir");
        base.join("downloads")
    }
    #[cfg(not(target_os = "android"))]
    {
        let base = app_handle
            .path()
            .app_data_dir()
            .expect("failed to get app data dir");
        base.join("downloads")
    }
}

/// Request storage permission on Android. Returns true if already granted.
#[tauri::command]
pub async fn request_storage_permission(app: tauri::AppHandle) -> Result<bool, CommandError> {
    #[cfg(target_os = "android")]
    {
        use tauri_plugin_shell::ShellExt;
        let shell = app.shell();
        // Open app's "All files access" settings page
        let result = shell
            .command("am")
            .args([
                "start",
                "-a",
                "android.settings.MANAGE_APP_ALL_FILES_ACCESS_PERMISSION",
                "-d",
                "package:com.vidbox.app",
            ])
            .output()
            .await;
        match result {
            Ok(_) => Ok(true),
            Err(e) => Err(CommandError::Internal(e.to_string())),
        }
    }
    #[cfg(not(target_os = "android"))]
    {
        Ok(true)
    }
}

// ---------------------------------------------------------------------------
// Tauri Commands
// ---------------------------------------------------------------------------

#[tauri::command]
pub fn list_downloads(
    state: tauri::State<'_, AppState>,
) -> Result<Vec<DownloadTask>, CommandError> {
    let conn = state
        .conn
        .lock()
        .map_err(|e| CommandError::Internal(e.to_string()))?;
    let mut stmt = conn.prepare(&format!(
        "SELECT {} FROM downloads ORDER BY created_at DESC",
        DOWNLOAD_COLUMNS
    ))?;

    let rows = stmt.query_map([], row_to_download_task)?;
    let mut result = Vec::new();
    for row in rows {
        result.push(row?);
    }
    Ok(result)
}

#[tauri::command]
pub async fn start_download(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    req: CreateDownloadRequest,
) -> Result<DownloadTask, CommandError> {
    // Validate request parameters
    if req.url.is_empty() || req.title.is_empty() || req.episode_name.is_empty() {
        return Err(CommandError::BadRequest(
            "URL, Title, and Episode Name cannot be empty".to_string(),
        ));
    }
    validate_external_url(&req.url)?;

    let task = {
        let conn = state
            .conn
            .lock()
            .map_err(|e| CommandError::Internal(e.to_string()))?;

        // Check if task already exists
        let existing: Option<DownloadTask> = {
            let mut stmt = conn.prepare(&format!(
                "SELECT {} FROM downloads WHERE url = ?1 AND title = ?2 AND episode_name = ?3",
                DOWNLOAD_COLUMNS
            ))?;
            let mut rows = stmt.query_map(
                params![req.url, req.title, req.episode_name],
                row_to_download_task,
            )?;
            rows.next().transpose()?
        };

        if let Some(task) = existing {
            if task.status == "downloading" || task.status == "pending" {
                return Ok(task);
            }

            // If it was paused, failed, or completed but file got deleted, restart/resume
            let mut updated_task = task.clone();
            updated_task.status = "pending".to_string();
            updated_task.error_message = None;
            updated_task.updated_at = chrono::Utc::now().timestamp();

            conn.execute(
                "UPDATE downloads SET status = 'pending', error_message = NULL, updated_at = ?1 WHERE id = ?2",
                params![updated_task.updated_at, task.id],
            )?;

            updated_task
        } else {
            // Create a new task
            let now = chrono::Utc::now().timestamp();
            let task = DownloadTask {
                id: Uuid::new_v4().to_string(),
                url: req.url,
                title: req.title,
                episode_name: req.episode_name,
                status: "pending".to_string(),
                progress: 0.0,
                speed: None,
                error_message: None,
                file_path: None,
                quality: Some(req.quality.clone()),
                created_at: now,
                updated_at: now,
            };

            conn.execute(
                "INSERT INTO downloads (id, url, title, episode_name, status, progress, quality, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![
                    task.id,
                    task.url,
                    task.title,
                    task.episode_name,
                    task.status,
                    task.progress,
                    task.quality,
                    task.created_at,
                    task.updated_at,
                ],
            )?;

            task
        }
    };

    spawn_download_task(app, state, task.clone(), req.quality);

    Ok(task)
}

#[tauri::command]
pub async fn pause_download(
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<serde_json::Value, CommandError> {
    // Check if task exists
    let existing = {
        let conn = state
            .conn
            .lock()
            .map_err(|e| CommandError::Internal(e.to_string()))?;
        let mut stmt = conn.prepare(&format!(
            "SELECT {} FROM downloads WHERE id = ?1",
            DOWNLOAD_COLUMNS
        ))?;
        let mut rows = stmt.query_map(params![id], row_to_download_task)?;
        rows.next().transpose()?
    };

    let task = match existing {
        Some(t) => t,
        None => {
            return Err(CommandError::NotFound(format!(
                "Download task {} not found",
                id
            )))
        }
    };

    if task.status != "downloading" && task.status != "pending" {
        return Ok(serde_json::json!({ "status": task.status, "message": "Task is not running" }));
    }

    // Set cancellation flag
    {
        let active = get_active_tasks().read().await;
        if let Some(cancel_flag) = active.get(&id) {
            cancel_flag.store(true, Ordering::SeqCst);
        }
    }

    // Update status to paused in DB
    {
        let conn = state
            .conn
            .lock()
            .map_err(|e| CommandError::Internal(e.to_string()))?;
        conn.execute(
            "UPDATE downloads SET status = 'paused', speed = NULL, updated_at = ?1 WHERE id = ?2",
            params![chrono::Utc::now().timestamp(), id],
        )?;
    }

    Ok(serde_json::json!({ "status": "paused", "message": "Task paused successfully" }))
}

#[tauri::command]
pub async fn resume_download(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<DownloadTask, CommandError> {
    let existing = {
        let conn = state
            .conn
            .lock()
            .map_err(|e| CommandError::Internal(e.to_string()))?;
        let mut stmt = conn.prepare(&format!(
            "SELECT {} FROM downloads WHERE id = ?1",
            DOWNLOAD_COLUMNS
        ))?;
        let mut rows = stmt.query_map(params![id], row_to_download_task)?;
        rows.next().transpose()?
    };

    let mut task = match existing {
        Some(t) => t,
        None => {
            return Err(CommandError::NotFound(format!(
                "Download task {} not found",
                id
            )))
        }
    };

    if task.status == "downloading" || task.status == "pending" {
        return Ok(task);
    }

    task.status = "pending".to_string();
    task.error_message = None;
    task.updated_at = chrono::Utc::now().timestamp();

    {
        let conn = state
            .conn
            .lock()
            .map_err(|e| CommandError::Internal(e.to_string()))?;
        conn.execute(
            "UPDATE downloads SET status = 'pending', error_message = NULL, updated_at = ?1 WHERE id = ?2",
            params![task.updated_at, id],
        )?;
    }

    let quality = task.quality.clone().unwrap_or_else(|| "auto".to_string());
    spawn_download_task(app, state, task.clone(), quality);

    Ok(task)
}

#[tauri::command]
pub async fn delete_download(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    id: String,
) -> Result<serde_json::Value, CommandError> {
    // 1. Cancel if running
    {
        let active = get_active_tasks().read().await;
        if let Some(cancel_flag) = active.get(&id) {
            cancel_flag.store(true, Ordering::SeqCst);
        }
    }

    // 2. Get task details to delete files
    let existing = {
        let conn = state
            .conn
            .lock()
            .map_err(|e| CommandError::Internal(e.to_string()))?;
        let mut stmt = conn.prepare(&format!(
            "SELECT {} FROM downloads WHERE id = ?1",
            DOWNLOAD_COLUMNS
        ))?;
        let mut rows = stmt.query_map(params![id], row_to_download_task)?;
        rows.next().transpose()?
    };

    if let Some(task) = existing {
        let downloads_dir = get_downloads_dir(&app);

        // Delete temp folder
        let temp_dir = downloads_dir.join(format!("temp_{}", id));
        if temp_dir.exists() {
            let _ = std::fs::remove_dir_all(&temp_dir);
        }

        // Delete final file if exists
        if let Some(ref file_name) = task.file_path {
            let file_path = downloads_dir.join(file_name);
            if file_path.exists() {
                let _ = std::fs::remove_file(&file_path);
            }
        }
    }

    // 3. Delete from DB
    {
        let conn = state
            .conn
            .lock()
            .map_err(|e| CommandError::Internal(e.to_string()))?;
        conn.execute("DELETE FROM downloads WHERE id = ?1", params![id])?;
    }

    Ok(serde_json::json!({ "id": id, "deleted": true }))
}

#[tauri::command]
pub async fn open_download_folder(
    app: tauri::AppHandle,
) -> Result<String, CommandError> {
    let dir = get_downloads_dir(&app);
    if !dir.exists() {
        std::fs::create_dir_all(&dir)
            .map_err(|e| CommandError::Internal(e.to_string()))?;
    }
    let path_str = dir.to_string_lossy().to_string();

    // On Android, try to open the file manager
    #[cfg(target_os = "android")]
    {
        use tauri_plugin_shell::ShellExt;
        let shell = app.shell();
        // Try to open the app's external files directory
        // This path is accessible by file managers with "All files access"
        let _ = shell
            .command("am")
            .args([
                "start",
                "-a",
                "android.intent.action.VIEW",
                "-d",
                "content://com.android.externalstorage.documents/document/primary:Android%2Fdata%2Fcom.vidbox.app%2Ffiles%2Fdownloads",
                "-t",
                "resource/folder",
            ])
            .output()
            .await;
    }

    Ok(path_str)
}

#[tauri::command]
pub async fn probe_download(req: ProbeRequest) -> Result<ProbeResponse, CommandError> {
    if req.url.is_empty() {
        return Err(CommandError::BadRequest(
            "URL cannot be empty".to_string(),
        ));
    }
    validate_external_url(&req.url)?;

    let client = build_reqwest_client()
        .map_err(|e| CommandError::Internal(format!("Failed to build HTTP client: {}", e)))?;

    let resp = build_get_request(&client, &req.url)
        .send()
        .await
        .map_err(|e| CommandError::Internal(format!("Failed to fetch URL: {}", e)))?;

    if !resp.status().is_success() {
        return Err(CommandError::Internal(format!(
            "HTTP Status: {}",
            resp.status()
        )));
    }

    let content_type = resp
        .headers()
        .get("content-type")
        .and_then(|h| h.to_str().ok())
        .unwrap_or("")
        .to_lowercase();
    let final_url = resp.url().clone();
    let final_url_str = final_url.as_str().to_lowercase();

    let is_html = content_type.contains("text/html")
        || final_url_str.contains(".html")
        || final_url_str.contains(".htm")
        || final_url_str.contains("share")
        || final_url_str.contains("play");

    let (video_url, m3u8_body) = if is_html {
        let html_text = resp
            .text()
            .await
            .map_err(|e| CommandError::Internal(format!("Failed to read HTML: {}", e)))?;
        if let Some(m3u8_url_str) = extract_m3u8_from_html(&html_text) {
            let m3u8_abs_url = resolve_url(&final_url, &m3u8_url_str);
            let real_resp = build_get_request(&client, &m3u8_abs_url)
                .send()
                .await
                .map_err(|e| CommandError::Internal(format!("Failed to fetch m3u8: {}", e)))?;
            if !real_resp.status().is_success() {
                return Err(CommandError::Internal(format!(
                    "M3U8 HTTP Status: {}",
                    real_resp.status()
                )));
            }
            let real_url = real_resp.url().clone();
            let real_text = real_resp
                .text()
                .await
                .map_err(|e| CommandError::Internal(format!("Failed to read m3u8: {}", e)))?;
            (real_url, real_text)
        } else {
            return Ok(ProbeResponse {
                is_m3u8: false,
                variants: vec![],
            });
        }
    } else {
        let body_bytes = resp
            .bytes()
            .await
            .map_err(|e| CommandError::Internal(format!("Failed to read body: {}", e)))?;
        let sniff = std::str::from_utf8(&body_bytes[..body_bytes.len().min(20)])
            .unwrap_or("")
            .trim_start()
            .to_string();
        if sniff.starts_with("#EXTM3U") || sniff.starts_with("#EXT") {
            let body_text = String::from_utf8_lossy(&body_bytes).to_string();
            (final_url, body_text)
        } else {
            // Not m3u8 -- direct video file, no quality variants
            return Ok(ProbeResponse {
                is_m3u8: false,
                variants: vec![],
            });
        }
    };

    // Check if it's a master playlist
    if m3u8_body.contains("#EXT-X-STREAM-INF") {
        let variants = parse_m3u8_variants(&m3u8_body, &video_url);
        Ok(ProbeResponse {
            is_m3u8: true,
            variants,
        })
    } else {
        // It's already a media playlist (single quality)
        Ok(ProbeResponse {
            is_m3u8: true,
            variants: vec![],
        })
    }
}

// ---------------------------------------------------------------------------
// Background download engine
// ---------------------------------------------------------------------------

/// Spawn a background download task using tauri::async_runtime
fn spawn_download_task(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    task: DownloadTask,
    quality: String,
) {
    // We need to get a connection clone for the background task.
    // Since rusqlite::Connection isn't Clone, we open a new connection to the same DB.
    let db_path = {
        let conn = state
            .conn
            .lock()
            .expect("Failed to lock DB for path extraction");
        // Get the DB path from the existing connection
        let path: String = conn
            .query_row("PRAGMA database_list", [], |row| row.get(2))
            .unwrap_or_default();
        path
    };

    let task_id = task.id.clone();
    let cancel_flag = Arc::new(AtomicBool::new(false));

    tauri::async_runtime::spawn(async move {
        // Add to active tasks
        {
            let mut active = get_active_tasks().write().await;
            active.insert(task_id.clone(), cancel_flag.clone());
        }

        // Open a new connection for the background task
        let bg_conn = match rusqlite::Connection::open(&db_path) {
            Ok(c) => c,
            Err(e) => {
                tracing::error!("Failed to open DB connection for download task: {}", e);
                let mut active = get_active_tasks().write().await;
                active.remove(&task_id);
                return;
            }
        };

        // Run the main downloader loop
        let conn = std::sync::Mutex::new(bg_conn);
        let res = run_download_loop(app.clone(), conn, task.clone(), cancel_flag.clone(), quality).await;

        // Remove from active tasks
        {
            let mut active = get_active_tasks().write().await;
            active.remove(&task_id);
        }

        // Handle error results
        if let Err(e) = res {
            let err_msg = e.to_string();
            let is_cancelled = cancel_flag.load(Ordering::SeqCst) || err_msg.contains("Paused");

            let final_status = if is_cancelled {
                "paused"
            } else {
                "failed"
            };

            // Re-open a connection for the error update
            if let Ok(c) = rusqlite::Connection::open(&db_path) {
                let _ = c.execute(
                    "UPDATE downloads SET status = ?1, error_message = ?2, speed = NULL, updated_at = ?3 WHERE id = ?4",
                    params![
                        final_status,
                        if is_cancelled { None } else { Some(&err_msg) },
                        chrono::Utc::now().timestamp(),
                        task.id,
                    ],
                );
            }

            // Emit progress event
            let _ = app.emit(
                "download-progress",
                serde_json::json!({
                    "id": task.id,
                    "status": final_status,
                    "progress": task.progress,
                    "speed": null,
                    "error_message": if is_cancelled { None } else { Some(err_msg) },
                }),
            );
        }
    });
}

/// Convert bandwidth (bps) to a human-readable resolution label
fn bandwidth_to_resolution(bandwidth: u64) -> String {
    match bandwidth {
        0..=500_000 => "240p".to_string(),
        500_001..=1_000_000 => "360p".to_string(),
        1_000_001..=2_000_000 => "480p".to_string(),
        2_000_001..=4_000_000 => "720p".to_string(),
        4_000_001..=8_000_000 => "1080p".to_string(),
        8_000_001..=15_000_000 => "1440p".to_string(),
        _ => "4K".to_string(),
    }
}

/// Parse a master m3u8 playlist and extract variant streams
fn parse_m3u8_variants(body: &str, base_url: &reqwest::Url) -> Vec<QualityVariant> {
    let mut variants: Vec<QualityVariant> = Vec::new();
    let mut pending_bandwidth: u64 = 0;
    let mut pending_resolution: Option<String> = None;

    for line in body.lines() {
        let trimmed = line.trim();
        if trimmed.starts_with("#EXT-X-STREAM-INF:") {
            // Extract BANDWIDTH
            if let Some(bw_start) = trimmed.find("BANDWIDTH=") {
                let bw_str = &trimmed[bw_start + 10..];
                let bw_end = bw_str
                    .find(|c: char| !c.is_ascii_digit())
                    .unwrap_or(bw_str.len());
                pending_bandwidth = bw_str[..bw_end].parse().unwrap_or(0);
            }
            // Extract RESOLUTION
            pending_resolution = if let Some(res_start) = trimmed.find("RESOLUTION=") {
                let res_str = &trimmed[res_start + 11..];
                let res_end = res_str
                    .find(|c: char| c == ',' || c == ' ')
                    .unwrap_or(res_str.len());
                Some(res_str[..res_end].to_string())
            } else {
                None
            };
        } else if !trimmed.starts_with('#') && !trimmed.is_empty() && pending_bandwidth > 0 {
            let abs_url = resolve_url(base_url, trimmed);
            let label = pending_resolution
                .clone()
                .unwrap_or_else(|| bandwidth_to_resolution(pending_bandwidth));
            variants.push(QualityVariant {
                bandwidth: pending_bandwidth,
                resolution: pending_resolution.clone(),
                label,
                url: abs_url.to_string(),
            });
            pending_bandwidth = 0;
            pending_resolution = None;
        }
    }

    variants.sort_by(|a, b| b.bandwidth.cmp(&a.bandwidth));
    variants
}

/// Helper to resolve URLs
fn resolve_url(base: &reqwest::Url, relative: &str) -> String {
    if relative.starts_with("http://") || relative.starts_with("https://") {
        relative.to_string()
    } else if let Ok(resolved) = base.join(relative) {
        resolved.to_string()
    } else {
        relative.to_string()
    }
}

/// Helper to build a GET request with standard headers and an automatic Referer
fn build_get_request(client: &reqwest::Client, url: &str) -> reqwest::RequestBuilder {
    let mut req = client
        .get(url)
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        )
        .header("Accept", "*/*")
        .header("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8");

    if let Ok(parsed) = url::Url::parse(url) {
        if let Some(host) = parsed.host_str() {
            let origin = format!("{}://{}", parsed.scheme(), host);
            req = req.header("Referer", format!("{}/", origin));
        }
    }

    req
}

/// Helper to build a reqwest client matching the proxy's configuration
fn build_reqwest_client() -> anyhow::Result<reqwest::Client> {
    let mut builder = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::limited(5))
        .timeout(std::time::Duration::from_secs(30))
        .danger_accept_invalid_certs(true);

    if std::env::var("VIDBOX_PROXY_STREAMS").unwrap_or_default() != "true" {
        builder = builder.no_proxy();
    }

    Ok(builder.build()?)
}

/// Sniff and extract a `.m3u8` URL from HTML text, if present.
fn extract_m3u8_from_html(html: &str) -> Option<String> {
    let index = html.find(".m3u8")?;

    let start_candidates = ['"', '\'', '`', ' ', '\t', '\n', '>', '='];
    let start = html[..index].rfind(|c| start_candidates.contains(&c))?;
    let start_idx = start + 1;

    let delimiter = html.as_bytes().get(start).map(|&b| b as char)?;
    let end_idx = if delimiter == '"' || delimiter == '\'' || delimiter == '`' {
        html[start_idx..].find(delimiter).map(|idx| start_idx + idx)?
    } else {
        let end = html[index..].find(|c| [' ', '\t', '\n', '<', '>', ';'].contains(&c))?;
        index + end
    };

    let candidate = html[start_idx..end_idx].trim().to_string();
    if !candidate.is_empty() {
        Some(candidate)
    } else {
        None
    }
}

// ---------------------------------------------------------------------------
// Downloader loop implementation
// ---------------------------------------------------------------------------

fn sanitize_filename(s: &str) -> String {
    s.chars()
        .map(|c| {
            if matches!(
                c,
                '/' | '\\' | '?' | '%' | '*' | ':' | '|' | '"' | '<' | '>' | ' ' | '\t' | '\n'
                    | '\r'
            ) {
                '_'
            } else {
                c
            }
        })
        .collect()
}

async fn run_download_loop(
    app: tauri::AppHandle,
    conn: std::sync::Mutex<rusqlite::Connection>,
    task: DownloadTask,
    cancel_flag: Arc<AtomicBool>,
    quality: String,
) -> anyhow::Result<()> {
    // 1. Update status to downloading in DB
    conn.lock().unwrap().execute(
        "UPDATE downloads SET status = 'downloading', error_message = NULL, updated_at = ?1 WHERE id = ?2",
        params![chrono::Utc::now().timestamp(), task.id],
    )?;

    // Emit progress
    let _ = app.emit(
        "download-progress",
        serde_json::json!({
            "id": task.id,
            "status": "downloading",
            "progress": 0.0,
            "speed": null,
            "error_message": null,
        }),
    );

    // 2. Setup directory paths
    let downloads_dir = get_downloads_dir(&app);
    if !downloads_dir.exists() {
        std::fs::create_dir_all(&downloads_dir)?;
    }
    let temp_dir = downloads_dir.join(format!("temp_{}", task.id));
    std::fs::create_dir_all(&temp_dir)?;

    if cancel_flag.load(Ordering::SeqCst) {
        return Err(anyhow::anyhow!("Paused"));
    }

    // 3. Fetch content headers to detect HTML/M3U8/MP4
    let client = build_reqwest_client()?;

    let resp = build_get_request(&client, &task.url).send().await?;

    if !resp.status().is_success() {
        return Err(anyhow::anyhow!(
            "Failed to fetch video URL. HTTP Status: {}",
            resp.status()
        ));
    }

    let content_type = resp
        .headers()
        .get("content-type")
        .and_then(|h| h.to_str().ok())
        .unwrap_or("");
    let content_type_lower = content_type.to_lowercase();
    let final_url = resp.url().clone();
    let final_url_str = final_url.as_str().to_lowercase();

    // Check if it's likely a webpage player (HTML)
    let is_html = content_type_lower.contains("text/html")
        || final_url_str.contains(".html")
        || final_url_str.contains(".htm")
        || final_url_str.contains("share")
        || final_url_str.contains("play");

    let (video_url, m3u8_body) = if is_html {
        let html_text = resp.text().await?;
        if let Some(m3u8_url_str) = extract_m3u8_from_html(&html_text) {
            let m3u8_abs_url = resolve_url(&final_url, &m3u8_url_str);
            tracing::info!(
                "Extracted m3u8 URL from HTML in downloader: {}",
                m3u8_abs_url
            );

            let real_resp = build_get_request(&client, &m3u8_abs_url).send().await?;

            if !real_resp.status().is_success() {
                return Err(anyhow::anyhow!(
                    "Failed to fetch extracted M3U8. HTTP Status: {}",
                    real_resp.status()
                ));
            }

            let real_url = real_resp.url().clone();
            let real_text = real_resp.text().await?;
            (real_url, Some(real_text))
        } else {
            return Err(anyhow::anyhow!(
                "The link is a webpage, but no video stream was found inside it."
            ));
        }
    } else {
        let body_bytes = resp.bytes().await?;
        let body_is_m3u8 = {
            let sniff = std::str::from_utf8(&body_bytes[..body_bytes.len().min(20)])
                .unwrap_or("")
                .trim_start();
            sniff.starts_with("#EXTM3U") || sniff.starts_with("#EXT")
        };
        if body_is_m3u8 {
            tracing::info!(
                "Sniffed m3u8 content from non-HTML response for URL: {}",
                final_url
            );
            (
                final_url,
                Some(String::from_utf8_lossy(&body_bytes).to_string()),
            )
        } else {
            // Not m3u8, not HTML -- treat as direct video file.
            let safe_title = sanitize_filename(&task.title);
            let safe_episode = sanitize_filename(&task.episode_name);
            let final_filename = format!("{}_{}.mp4", safe_title, safe_episode);
            let final_file_path = downloads_dir.join(&final_filename);

            std::fs::write(&final_file_path, &body_bytes)?;

            let _ = std::fs::remove_dir_all(&temp_dir);

            conn.lock().unwrap().execute(
                "UPDATE downloads SET status = 'completed', progress = 100.0, speed = NULL, file_path = ?1, updated_at = ?2 WHERE id = ?3",
                params![final_filename, chrono::Utc::now().timestamp(), task.id],
            )?;

            let _ = app.emit(
                "download-progress",
                serde_json::json!({
                    "id": task.id,
                    "status": "completed",
                    "progress": 100.0,
                    "speed": null,
                    "error_message": null,
                }),
            );

            return Ok(());
        }
    };

    if cancel_flag.load(Ordering::SeqCst) {
        return Err(anyhow::anyhow!("Paused"));
    }

    // Determine if it is M3U8 or direct file
    let video_url_str = video_url.as_str().to_lowercase();
    let is_m3u8 = m3u8_body.is_some()
        || video_url_str.contains(".m3u8")
        || content_type_lower.contains("mpegurl")
        || content_type_lower.contains("x-mpegurl");

    if !is_m3u8 {
        // Direct streaming download (MP4/MKV)
        let safe_title = sanitize_filename(&task.title);
        let safe_episode = sanitize_filename(&task.episode_name);
        let final_filename = format!("{}_{}.mp4", safe_title, safe_episode);
        let final_file_path = downloads_dir.join(&final_filename);

        let stream_resp = build_get_request(&client, video_url.as_str())
            .send()
            .await?;

        if !stream_resp.status().is_success() {
            return Err(anyhow::anyhow!(
                "Failed to stream video file. HTTP Status: {}",
                stream_resp.status()
            ));
        }

        let total_size = stream_resp.content_length().unwrap_or(0);
        let mut file = std::fs::File::create(&final_file_path)?;
        let mut downloaded: u64 = 0;

        let app_clone = app.clone();
        let task_id_clone = task.id.clone();
        let cancel_flag_clone = cancel_flag.clone();
        let downloaded_bytes = Arc::new(std::sync::atomic::AtomicU64::new(0));
        let downloaded_bytes_clone = downloaded_bytes.clone();

        let conn_for_progress = Arc::new(conn);
        let conn_progress = conn_for_progress.clone();
        let progress_reporter = tokio::spawn(async move {
            let mut last_bytes = 0;
            loop {
                tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;
                if cancel_flag_clone.load(Ordering::SeqCst) {
                    break;
                }
                let current_bytes = downloaded_bytes_clone.load(Ordering::SeqCst);
                let progress = if total_size > 0 {
                    (current_bytes as f64 / total_size as f64) * 100.0
                } else {
                    0.0
                };

                let bytes_in_2s = current_bytes.saturating_sub(last_bytes);
                last_bytes = current_bytes;

                let speed_kb = (bytes_in_2s as f64 / 2048.0) as u64;
                let speed_str = if speed_kb > 1024 {
                    format!("{:.2} MB/s", speed_kb as f64 / 1024.0)
                } else {
                    format!("{} KB/s", speed_kb)
                };

                // Update DB progress
                if let Ok(c) = conn_progress.lock() {
                    let _ = c.execute(
                        "UPDATE downloads SET progress = ?1, speed = ?2, updated_at = ?3 WHERE id = ?4",
                        params![progress, speed_str, chrono::Utc::now().timestamp(), task_id_clone],
                    );
                }

                let _ = app_clone.emit(
                    "download-progress",
                    serde_json::json!({
                        "id": task_id_clone,
                        "status": "downloading",
                        "progress": progress,
                        "speed": speed_str,
                        "error_message": null,
                    }),
                );
            }
        });

        let mut response = stream_resp;
        while let Some(chunk) = response.chunk().await? {
            if cancel_flag.load(Ordering::SeqCst) {
                progress_reporter.abort();
                return Err(anyhow::anyhow!("Paused"));
            }
            std::io::Write::write_all(&mut file, &chunk)?;
            downloaded += chunk.len() as u64;
            downloaded_bytes.store(downloaded, Ordering::SeqCst);
        }

        progress_reporter.abort();

        let _ = std::fs::remove_dir_all(&temp_dir);

        conn_for_progress.lock().unwrap().execute(
            "UPDATE downloads SET status = 'completed', progress = 100.0, speed = NULL, file_path = ?1, updated_at = ?2 WHERE id = ?3",
            params![final_filename, chrono::Utc::now().timestamp(), task.id],
        )?;

        let _ = app.emit(
            "download-progress",
            serde_json::json!({
                "id": task.id,
                "status": "completed",
                "progress": 100.0,
                "speed": null,
                "error_message": null,
            }),
        );

        return Ok(());
    }

    // If it is M3U8, parse segments
    let body = match m3u8_body {
        Some(b) => b,
        None => {
            let m3u8_resp = build_get_request(&client, video_url.as_str())
                .send()
                .await?;
            if !m3u8_resp.status().is_success() {
                return Err(anyhow::anyhow!(
                    "Failed to fetch M3U8. HTTP Status: {}",
                    m3u8_resp.status()
                ));
            }
            m3u8_resp.text().await?
        }
    };

    let mut final_m3u8_url = video_url;

    // Check if this is a master playlist (contains EXT-X-STREAM-INF)
    let media_body = if body.contains("#EXT-X-STREAM-INF") {
        tracing::info!("[Download {}] Detected master playlist", task.id);
        let variants = parse_m3u8_variants(&body, &final_m3u8_url);

        if variants.is_empty() {
            return Err(anyhow::anyhow!("Master playlist has no variant streams"));
        }

        // Select variant based on quality preference
        let selected = match quality.as_str() {
            "lowest" => variants.last().cloned(),
            "auto" | "" => variants.first().cloned(),
            label => variants
                .iter()
                .find(|v| {
                    v.label.to_lowercase().contains(&label.to_lowercase())
                        || label.to_lowercase().contains(&v.label.to_lowercase())
                })
                .cloned()
                .or_else(|| variants.first().cloned()),
        };

        let selected = selected.ok_or_else(|| anyhow::anyhow!("No variant selected"))?;
        tracing::info!(
            "[Download {}] Quality '{}': selected variant ({} kbps, {}): {}",
            task.id,
            quality,
            selected.bandwidth / 1000,
            selected.label,
            selected.url
        );

        // Fetch the actual media playlist
        let variant_resp = build_get_request(&client, &selected.url).send().await?;
        if !variant_resp.status().is_success() {
            return Err(anyhow::anyhow!(
                "Failed to fetch variant m3u8. HTTP Status: {}",
                variant_resp.status()
            ));
        }
        let variant_url = variant_resp.url().clone();
        let variant_text = variant_resp.text().await?;
        tracing::info!(
            "[Download {}] Variant m3u8 fetched from {}, {} bytes",
            task.id,
            variant_url,
            variant_text.len()
        );
        final_m3u8_url = variant_url;
        variant_text
    } else {
        body
    };

    // Parse playlist segments from the media playlist
    let mut segment_urls = Vec::new();
    for line in media_body.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        segment_urls.push(resolve_url(&final_m3u8_url, line));
    }

    let total_segments = segment_urls.len();
    tracing::info!(
        "[Download {}] Parsed {} segments from m3u8. Base URL: {}",
        task.id,
        total_segments,
        final_m3u8_url
    );
    if total_segments > 0 {
        tracing::info!(
            "[Download {}] First segment: {}",
            task.id,
            segment_urls[0]
        );
        tracing::info!(
            "[Download {}] Last segment: {}",
            task.id,
            segment_urls[total_segments - 1]
        );
    }
    if total_segments == 0 {
        return Err(anyhow::anyhow!(
            "No playable segments found in M3U8 playlist"
        ));
    }

    // 4. Initial progress calculation for resumption
    let downloaded_count = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let downloaded_bytes = Arc::new(std::sync::atomic::AtomicU64::new(0));

    for idx in 0..total_segments {
        let segment_file = temp_dir.join(format!("{:06}.ts", idx));
        if segment_file.exists() && segment_file.metadata()?.len() > 0 {
            downloaded_count.fetch_add(1, Ordering::SeqCst);
        }
    }

    let initial_count = downloaded_count.load(Ordering::SeqCst);
    let initial_progress = (initial_count as f64 / total_segments as f64) * 100.0;
    conn.lock().unwrap().execute(
        "UPDATE downloads SET progress = ?1, updated_at = ?2 WHERE id = ?3",
        params![initial_progress, chrono::Utc::now().timestamp(), task.id],
    )?;

    if cancel_flag.load(Ordering::SeqCst) {
        return Err(anyhow::anyhow!("Paused"));
    }

    // Progress reporter thread
    let app_clone = app.clone();
    let task_id_clone = task.id.clone();
    let downloaded_count_clone = downloaded_count.clone();
    let downloaded_bytes_clone = downloaded_bytes.clone();
    let cancel_flag_clone = cancel_flag.clone();
    let conn_for_progress = Arc::new(conn);
    let conn_progress = conn_for_progress.clone();

    let progress_reporter = tokio::spawn(async move {
        let mut last_bytes = 0;
        loop {
            tokio::time::sleep(tokio::time::Duration::from_secs(2)).await;

            if cancel_flag_clone.load(Ordering::SeqCst) {
                break;
            }

            let current_count = downloaded_count_clone.load(Ordering::SeqCst);
            let progress = (current_count as f64 / total_segments as f64) * 100.0;

            let current_bytes = downloaded_bytes_clone.load(Ordering::SeqCst);
            let bytes_in_2s = current_bytes.saturating_sub(last_bytes);
            last_bytes = current_bytes;

            let speed_kb = (bytes_in_2s as f64 / 2048.0) as u64;
            let speed_str = if speed_kb > 1024 {
                format!("{:.2} MB/s", speed_kb as f64 / 1024.0)
            } else {
                format!("{} KB/s", speed_kb)
            };

            // Update DB progress
            if let Ok(c) = conn_progress.lock() {
                let _ = c.execute(
                    "UPDATE downloads SET progress = ?1, speed = ?2, updated_at = ?3 WHERE id = ?4",
                    params![progress, speed_str, chrono::Utc::now().timestamp(), task_id_clone],
                );
            }

            let _ = app_clone.emit(
                "download-progress",
                serde_json::json!({
                    "id": task_id_clone,
                    "status": "downloading",
                    "progress": progress,
                    "speed": speed_str,
                    "error_message": null,
                }),
            );

            if current_count >= total_segments {
                break;
            }
        }
    });

    // 5. Download queue with a concurrency semaphore (max 4 parallel connections)
    let semaphore = Arc::new(tokio::sync::Semaphore::new(4));
    let mut join_handles = Vec::new();

    for (idx, segment_url) in segment_urls.into_iter().enumerate() {
        if cancel_flag.load(Ordering::SeqCst) {
            break;
        }

        let segment_file = temp_dir.join(format!("{:06}.ts", idx));
        if segment_file.exists() && segment_file.metadata()?.len() > 0 {
            continue; // Skip already downloaded segments
        }

        let sem = semaphore.clone();
        let client_clone = client.clone();
        let downloaded_count_clone = downloaded_count.clone();
        let downloaded_bytes_clone = downloaded_bytes.clone();
        let cancel_flag_clone = cancel_flag.clone();

        let handle = tokio::spawn(async move {
            let _permit = sem.acquire().await.unwrap();

            let mut retries = 3;
            while retries > 0 {
                if cancel_flag_clone.load(Ordering::SeqCst) {
                    return Err(anyhow::anyhow!("Paused"));
                }

                match download_segment(
                    &client_clone,
                    &segment_url,
                    &segment_file,
                    &downloaded_bytes_clone,
                )
                .await
                {
                    Ok(_) => {
                        downloaded_count_clone.fetch_add(1, Ordering::SeqCst);
                        return Ok(());
                    }
                    Err(_) => {
                        retries -= 1;
                        if retries > 0 {
                            tokio::time::sleep(tokio::time::Duration::from_millis(1000)).await;
                        }
                    }
                }
            }
            Err(anyhow::anyhow!(
                "Failed to download segment after 3 retries: {}",
                segment_url
            ))
        });

        join_handles.push(handle);
    }

    // Wait for all download tasks to complete
    let mut download_error = None;
    for handle in join_handles {
        match handle.await {
            Ok(Ok(())) => {}
            Ok(Err(e)) => {
                download_error = Some(e);
            }
            Err(_) => {
                download_error = Some(anyhow::anyhow!("Worker thread join failed"));
            }
        }
    }

    // Stop reporter thread
    progress_reporter.abort();

    if cancel_flag.load(Ordering::SeqCst) {
        return Err(anyhow::anyhow!("Paused"));
    }

    if let Some(err) = download_error {
        return Err(err);
    }

    // Double check segment count matches
    let final_count = downloaded_count.load(Ordering::SeqCst);
    tracing::info!(
        "[Download {}] Segment download complete: {}/{} segments downloaded",
        task.id,
        final_count,
        total_segments
    );
    if final_count < total_segments {
        return Err(anyhow::anyhow!(
            "Downloaded segments count mismatch: {}/{}",
            final_count,
            total_segments
        ));
    }

    // 6. Concatenate segment TS files into a single TS file, then remux to MP4
    let safe_title = sanitize_filename(&task.title);
    let safe_episode = sanitize_filename(&task.episode_name);
    let final_filename = format!("{}_{}.mp4", safe_title, safe_episode);
    let final_file_path = downloads_dir.join(&final_filename);

    // 6a. Concatenate all .ts segments into one temp TS file
    let ts_file_path = temp_dir.join("merged.ts");
    {
        let mut ts_file = std::fs::File::create(&ts_file_path)?;
        let mut total_bytes_written: u64 = 0;
        for idx in 0..total_segments {
            let segment_file = temp_dir.join(format!("{:06}.ts", idx));
            let mut input_file = std::fs::File::open(&segment_file)?;
            let copied = std::io::copy(&mut input_file, &mut ts_file)?;
            if idx < 3 || idx == total_segments - 1 {
                tracing::info!(
                    "[Download {}] Merged segment {:06}: {} bytes (total so far: {} bytes)",
                    task.id,
                    idx,
                    copied,
                    total_bytes_written + copied
                );
            }
            total_bytes_written += copied;
        }
        tracing::info!(
            "[Download {}] TS merge complete: {} total bytes",
            task.id,
            total_bytes_written
        );
    }

    // 6b. Remux TS -> MP4 using ffmpeg (copy codec, no re-encoding)
    let ffmpeg_path = get_ffmpeg_path(&app);
    tracing::info!(
        "[Download {}] Remuxing TS -> MP4 with ffmpeg at {:?}...",
        task.id,
        ffmpeg_path
    );
    let ffmpeg_output = tokio::process::Command::new(&ffmpeg_path)
        .args([
            "-y",
            "-i",
            ts_file_path.to_str().unwrap(),
            "-c",
            "copy",
            "-movflags",
            "+faststart",
            final_file_path.to_str().unwrap(),
        ])
        .output()
        .await;

    match ffmpeg_output {
        Ok(output) if output.status.success() => {
            tracing::info!(
                "[Download {}] ffmpeg remux successful: {}",
                task.id,
                final_filename
            );
            let _ = std::fs::remove_file(&ts_file_path);
        }
        Ok(output) => {
            let stderr = String::from_utf8_lossy(&output.stderr);
            tracing::warn!(
                "[Download {}] ffmpeg remux failed ({}), falling back to raw TS: {}",
                task.id,
                output.status,
                stderr
            );
            let fallback_filename = format!("{}_{}.ts", safe_title, safe_episode);
            let fallback_path = downloads_dir.join(&fallback_filename);
            let _ = std::fs::rename(&ts_file_path, &fallback_path);
            let _ = std::fs::remove_file(&final_file_path);
            conn_for_progress.lock().unwrap().execute(
                "UPDATE downloads SET status = 'completed', progress = 100.0, speed = NULL, file_path = ?1, updated_at = ?2 WHERE id = ?3",
                params![fallback_filename, chrono::Utc::now().timestamp(), task.id],
            )?;
            let _ = std::fs::remove_dir_all(&temp_dir);
            let _ = app.emit(
                "download-progress",
                serde_json::json!({
                    "id": task.id,
                    "status": "completed",
                    "progress": 100.0,
                    "speed": null,
                    "error_message": null,
                }),
            );
            return Ok(());
        }
        Err(e) => {
            tracing::error!(
                "[Download {}] Failed to run ffmpeg: {}. Falling back to raw TS.",
                task.id,
                e
            );
            let fallback_filename = format!("{}_{}.ts", safe_title, safe_episode);
            let fallback_path = downloads_dir.join(&fallback_filename);
            let _ = std::fs::rename(&ts_file_path, &fallback_path);
            let _ = std::fs::remove_file(&final_file_path);
            conn_for_progress.lock().unwrap().execute(
                "UPDATE downloads SET status = 'completed', progress = 100.0, speed = NULL, file_path = ?1, updated_at = ?2 WHERE id = ?3",
                params![fallback_filename, chrono::Utc::now().timestamp(), task.id],
            )?;
            let _ = std::fs::remove_dir_all(&temp_dir);
            let _ = app.emit(
                "download-progress",
                serde_json::json!({
                    "id": task.id,
                    "status": "completed",
                    "progress": 100.0,
                    "speed": null,
                    "error_message": null,
                }),
            );
            return Ok(());
        }
    }

    // 7. Cleanup temp files and update DB status to completed
    let _ = std::fs::remove_dir_all(&temp_dir);

    conn_for_progress.lock().unwrap().execute(
        "UPDATE downloads SET status = 'completed', progress = 100.0, speed = NULL, file_path = ?1, updated_at = ?2 WHERE id = ?3",
        params![final_filename, chrono::Utc::now().timestamp(), task.id],
    )?;

    let _ = app.emit(
        "download-progress",
        serde_json::json!({
            "id": task.id,
            "status": "completed",
            "progress": 100.0,
            "speed": null,
            "error_message": null,
        }),
    );

    Ok(())
}

async fn download_segment(
    client: &reqwest::Client,
    url: &str,
    dest: &std::path::Path,
    bytes_counter: &Arc<std::sync::atomic::AtomicU64>,
) -> anyhow::Result<()> {
    let resp = build_get_request(client, url).send().await?;

    if !resp.status().is_success() {
        return Err(anyhow::anyhow!(
            "Segment download error. Status: {} URL: {}",
            resp.status(),
            url
        ));
    }

    let bytes = resp.bytes().await?;

    // Validate: reject if content looks like HTML error page or is suspiciously small
    if bytes.len() < 16 {
        tracing::warn!("[Segment] Too small ({} bytes). URL: {}", bytes.len(), url);
        return Err(anyhow::anyhow!(
            "Segment too small ({} bytes), likely error page. URL: {}",
            bytes.len(),
            url
        ));
    }
    let head = &bytes[..bytes.len().min(32)];
    let looks_like_html =
        head.starts_with(b"<!DOCTYPE") || head.starts_with(b"<!doctype") || head.starts_with(b"<html");
    if looks_like_html {
        tracing::warn!("[Segment] HTML content detected. URL: {}", url);
        return Err(anyhow::anyhow!(
            "Segment is HTML (likely error/expired page). URL: {}",
            url
        ));
    }

    let len = bytes.len() as u64;

    std::fs::write(dest, bytes)?;
    bytes_counter.fetch_add(len, Ordering::SeqCst);

    Ok(())
}
