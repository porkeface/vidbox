mod commands;
mod db;
mod error;
mod source;

use commands::*;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .expect("failed to get app data dir");
            std::fs::create_dir_all(&app_dir).ok();
            let db_path = app_dir.join("vidbox.db");
            let conn = db::init_database(&db_path).expect("failed to initialize database");
            app.manage(db::AppState {
                conn: std::sync::Mutex::new(conn),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Sources
            list_sources,
            create_source,
            get_source,
            update_source,
            delete_source,
            // Videos
            get_video_categories,
            get_video_list,
            search_videos,
            get_video_detail,
            // Favorites
            list_favorites,
            add_favorite,
            remove_favorite,
            // History
            list_history,
            upsert_history,
            delete_history,
            clear_history,
            // Auth
            verify_download_key,
            // Downloads
            list_downloads,
            start_download,
            pause_download,
            resume_download,
            delete_download,
            open_download_folder,
            request_storage_permission,
            probe_download,
            // Proxy
            proxy_fetch,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
