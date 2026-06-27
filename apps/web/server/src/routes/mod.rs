pub mod downloads;
pub mod proxy;
pub mod sources;
pub mod userdata;
pub mod videos;

use axum::{
    routing::{delete, get, post, put},
    Router,
};
use sqlx::SqlitePool;

pub fn api_router(pool: SqlitePool) -> Router {
    Router::new()
        // Sources
        .route(
            "/sources",
            get(sources::list_sources).post(sources::create_source),
        )
        .route(
            "/sources/{id}",
            get(sources::get_source)
                .put(sources::update_source)
                .delete(sources::delete_source),
        )
        // Videos
        .route(
            "/videos/{sourceId}/categories",
            get(videos::get_categories),
        )
        .route(
            "/videos/{sourceId}/list",
            get(videos::get_video_list),
        )
        .route(
            "/videos/{sourceId}/search",
            get(videos::search_videos),
        )
        .route(
            "/videos/{sourceId}/detail/{videoId}",
            get(videos::get_video_detail),
        )
        // Favorites
        .route(
            "/favorites",
            get(userdata::list_favorites).post(userdata::add_favorite),
        )
        .route("/favorites/{id}", delete(userdata::remove_favorite))
        // Auth
        .route(
            "/auth/verify-download-key",
            post(userdata::verify_download_key),
        )
        // Watch History
        .route(
            "/history",
            get(userdata::list_history)
                .post(userdata::upsert_history)
                .delete(userdata::clear_history),
        )
        .route("/history/{id}", delete(userdata::delete_history))
        // Proxy
        .route("/proxy", get(proxy::proxy_stream))
        .route("/image-proxy", get(proxy::image_proxy))
        // Downloads
        .nest("/downloads", downloads::downloads_router(pool.clone()))
        .with_state(pool)
}
