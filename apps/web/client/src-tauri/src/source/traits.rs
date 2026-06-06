use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum SourceConfig {
    #[serde(rename = "maccms")]
    MacCMS {
        base_url: String,
        user_agent: Option<String>,
    },
    #[serde(rename = "emby")]
    Emby {
        server_url: String,
        api_key: String,
        user_id: String,
    },
    #[serde(rename = "jellyfin")]
    Jellyfin {
        server_url: String,
        api_key: String,
        user_id: String,
    },
    #[serde(rename = "alist")]
    Alist {
        server_url: String,
        token: String,
        root_path: String,
    },
    #[serde(rename = "webdav")]
    WebDAV {
        url: String,
        username: Option<String>,
        password: Option<String>,
    },
    #[serde(rename = "smb")]
    SMB {
        host: String,
        share: String,
        username: Option<String>,
        password: Option<String>,
        path: String,
    },
    #[serde(rename = "local")]
    Local { root_path: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Category {
    pub id: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoItem {
    pub id: String,
    pub source_id: String,
    pub title: String,
    pub cover_url: Option<String>,
    pub year: Option<u32>,
    pub video_type: Option<String>,
    pub area: Option<String>,
    pub director: Option<String>,
    pub actors: Option<Vec<String>>,
    pub description: Option<String>,
    pub rating: Option<f64>,
    pub status: Option<String>,
    pub tags: Option<Vec<String>>,
    pub updated_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlaySource {
    pub name: String,
    pub episodes: Vec<Episode>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Episode {
    pub name: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoDetail {
    #[serde(flatten)]
    pub item: VideoItem,
    pub play_sources: Vec<PlaySource>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaginatedResult<T: Serialize> {
    pub items: Vec<T>,
    pub page: u32,
    pub page_size: u32,
    pub total: u32,
    pub has_more: bool,
}

// SourceError for adapter-level errors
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

// SourceAdapter trait - uses async_trait for object safety (needed for Box<dyn SourceAdapter>)
#[async_trait::async_trait]
pub trait SourceAdapter: Send + Sync {
    fn adapter_type(&self) -> &str;

    async fn test_connection(&self, config: &SourceConfig) -> Result<bool, SourceError>;
    async fn get_categories(&self, config: &SourceConfig) -> Result<Vec<Category>, SourceError>;
    async fn get_video_list(
        &self,
        config: &SourceConfig,
        cat_id: &str,
        page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError>;
    async fn search(
        &self,
        config: &SourceConfig,
        keyword: &str,
        page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError>;
    async fn get_video_detail(
        &self,
        config: &SourceConfig,
        video_id: &str,
    ) -> Result<VideoDetail, SourceError>;
}
