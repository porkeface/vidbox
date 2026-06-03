mod config;
mod error;

use axum::{routing::get, Json, Router};
use config::AppConfig;
use serde_json::json;
use tower_http::cors::CorsLayer;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env().add_directive("info".parse()?))
        .init();

    let config = AppConfig::from_env();

    let cors = CorsLayer::permissive();

    let app = Router::new()
        .route("/api/health", get(health_check))
        .layer(cors);

    tracing::info!("VidBox server listening on {}", config.listen_addr);

    let listener = tokio::net::TcpListener::bind(config.listen_addr).await?;
    axum::serve(listener, app).await?;

    Ok(())
}

async fn health_check() -> Json<serde_json::Value> {
    Json(json!({ "status": "ok", "version": "0.1.0" }))
}
