mod config;
mod db;
mod error;
mod routes;
mod source;
mod util;

use axum::{routing::get, Json, Router};
use config::AppConfig;
use serde_json::json;
use sqlx::SqlitePool;
use tower_http::cors::{AllowHeaders, AllowOrigin, CorsLayer};
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env().add_directive("info".parse()?))
        .init();

    let config = AppConfig::from_env();

    let pool = db::create_pool(&config.database_url).await?;
    db::run_migrations(&pool).await?;
    tracing::info!("Database initialized");

    let cors = if config.cors_origins.contains(&"*".to_string()) {
        CorsLayer::permissive()
    } else {
        let origins: Vec<axum::http::HeaderValue> = config
            .cors_origins
            .iter()
            .filter_map(|o| o.parse().ok())
            .collect();
        CorsLayer::new()
            .allow_origin(AllowOrigin::list(origins))
            .allow_methods(tower_http::cors::Any)
            .allow_headers(AllowHeaders::any())
    };

    // Ensure downloads directory exists
    let _ = std::fs::create_dir_all("downloads");

    let api = routes::api_router(pool.clone());
    let app = Router::new()
        .route("/api/health", get(health_check))
        .with_state(pool.clone())
        .nest("/api", api)
        .nest_service("/api/downloads/file", tower_http::services::ServeDir::new("downloads"))
        .layer(cors);

    tracing::info!("VidBox server listening on {}", config.listen_addr);

    let listener = tokio::net::TcpListener::bind(config.listen_addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}

async fn health_check(
    axum::extract::State(_pool): axum::extract::State<SqlitePool>,
) -> Json<serde_json::Value> {
    Json(json!({ "status": "ok", "version": "0.1.0" }))
}
