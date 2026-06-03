use std::net::SocketAddr;

#[derive(Debug, Clone)]
pub struct AppConfig {
    pub listen_addr: SocketAddr,
    pub database_url: String,
    pub cors_origins: Vec<String>,
}

impl AppConfig {
    pub fn from_env() -> Self {
        let port = std::env::var("PORT").unwrap_or_else(|_| "3001".to_string());
        let db_path = std::env::var("DATABASE_URL")
            .unwrap_or_else(|_| "sqlite:vidbox.db?mode=rwc".to_string());

        Self {
            listen_addr: SocketAddr::from(([127, 0, 0, 1], port.parse().unwrap_or(3001))),
            database_url: db_path,
            cors_origins: vec!["http://localhost:5173".to_string()],
        }
    }
}
