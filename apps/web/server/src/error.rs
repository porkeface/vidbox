use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;

#[derive(Debug, thiserror::Error)]
pub enum SourceError {
    #[error("Network error: {0}")]
    Network(#[from] reqwest::Error),
    #[error("Parse error: {0}")]
    Parse(String),
    #[error("Authentication failed")]
    AuthFailed,
    #[error("Rate limited")]
    RateLimited,
    #[error("Cloudflare challenge detected")]
    CloudflareChallenge,
    #[error("Source unavailable: {0}")]
    Unavailable(String),
}

#[derive(Debug, thiserror::Error)]
pub enum AppError {
    #[error("Source error: {0}")]
    Source(#[from] SourceError),
    #[error("Database error: {0}")]
    Database(#[from] sqlx::Error),
    #[error("Not found: {0}")]
    NotFound(String),
    #[error("Bad request: {0}")]
    BadRequest(String),
    #[error("Internal error: {0}")]
    Internal(String),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match &self {
            AppError::Source(SourceError::CloudflareChallenge) => {
                (StatusCode::FORBIDDEN, self.to_string())
            }
            AppError::Source(SourceError::AuthFailed) => {
                (StatusCode::UNAUTHORIZED, self.to_string())
            }
            AppError::Source(SourceError::RateLimited) => {
                (StatusCode::TOO_MANY_REQUESTS, self.to_string())
            }
            AppError::NotFound(_) => (StatusCode::NOT_FOUND, self.to_string()),
            AppError::BadRequest(_) => (StatusCode::BAD_REQUEST, self.to_string()),
            _ => (StatusCode::INTERNAL_SERVER_ERROR, self.to_string()),
        };

        (status, Json(json!({ "error": message }))).into_response()
    }
}
