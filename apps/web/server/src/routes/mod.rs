pub mod sources;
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
        .with_state(pool)
}
