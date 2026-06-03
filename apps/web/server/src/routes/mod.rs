pub mod sources;

use axum::{
    routing::{delete, get, post, put},
    Router,
};
use sqlx::SqlitePool;

pub fn api_router(pool: SqlitePool) -> Router {
    Router::new()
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
        .with_state(pool)
}
