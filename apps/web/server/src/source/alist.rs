use super::traits::*;
use crate::error::SourceError;
use reqwest::Client;
use serde::{Deserialize, Serialize};

const PAGE_SIZE: u32 = 20;

const VIDEO_EXTENSIONS: &[&str] = &[".mp4", ".mkv", ".avi", ".mov", ".m3u8", ".flv", ".wmv"];

pub struct AlistAdapter {
    client: Client,
}

impl AlistAdapter {
    pub fn new() -> Self {
        let client = Client::builder()
            .timeout(std::time::Duration::from_secs(15))
            .build()
            .expect("Failed to build HTTP client");
        Self { client }
    }

    fn get_config(config: &SourceConfig) -> Result<(&str, &str, &str), SourceError> {
        match config {
            SourceConfig::Alist {
                server_url,
                token,
                root_path,
            } => Ok((server_url, token, root_path)),
            _ => Err(SourceError::Parse(
                "Invalid config type for Alist adapter".into(),
            )),
        }
    }

    async fn post<T: serde::de::DeserializeOwned>(
        &self,
        server_url: &str,
        token: &str,
        path: &str,
        body: &impl Serialize,
    ) -> Result<T, SourceError> {
        let url = format!("{}{}", server_url, path);
        let resp = self
            .client
            .post(&url)
            .header("Authorization", token)
            .json(body)
            .send()
            .await?;

        let status = resp.status();
        if status == reqwest::StatusCode::UNAUTHORIZED || status == reqwest::StatusCode::FORBIDDEN {
            return Err(SourceError::AuthFailed);
        }
        if !status.is_success() {
            return Err(SourceError::Unavailable(format!("HTTP {}", status)));
        }

        resp.json::<T>().await.map_err(SourceError::Network)
    }

    fn is_video_file(name: &str) -> bool {
        let lower = name.to_lowercase();
        VIDEO_EXTENSIONS.iter().any(|ext| lower.ends_with(ext))
    }

    fn file_name_from_path(path: &str) -> String {
        path.rsplit('/').next().unwrap_or(path).to_string()
    }
}

impl Default for AlistAdapter {
    fn default() -> Self {
        Self::new()
    }
}

// --- Alist API response types ---

#[derive(Debug, Deserialize)]
struct AlistResponse<T> {
    code: i32,
    message: String,
    data: Option<T>,
}

#[derive(Debug, Deserialize)]
struct AlistListData {
    content: Option<Vec<AlistFile>>,
    total: u32,
}

#[derive(Debug, Deserialize)]
struct AlistFile {
    name: String,
    size: u64,
    #[serde(rename = "is_dir")]
    is_dir: bool,
    modified: Option<String>,
    #[serde(rename = "thumb")]
    thumb: Option<String>,
    #[serde(rename = "type")]
    file_type: Option<u32>,
}

#[derive(Debug, Deserialize)]
struct AlistGetData {
    #[serde(flatten)]
    file: AlistFile,
    #[serde(rename = "raw_url")]
    raw_url: Option<String>,
    #[serde(rename = "provider")]
    provider: Option<String>,
}

#[derive(Debug, Deserialize)]
struct AlistSearchData {
    content: Option<Vec<AlistFile>>,
    total: u32,
}

#[derive(Serialize)]
struct AlistListRequest<'a> {
    dir: &'a str,
    page: u32,
    per_page: u32,
}

#[derive(Serialize)]
struct AlistSearchRequest<'a> {
    parent: &'a str,
    keyword: &'a str,
    page: u32,
    per_page: u32,
}

#[derive(Serialize)]
struct AlistGetRequest<'a> {
    path: &'a str,
}

fn alist_file_to_video(file: &AlistFile, dir_path: &str, source_id: &str) -> VideoItem {
    let full_path = format!("{}/{}", dir_path.trim_end_matches('/'), file.name);
    VideoItem {
        id: full_path,
        source_id: source_id.to_string(),
        title: file.name.clone(),
        cover_url: file.thumb.clone(),
        year: None,
        video_type: Some("Video".to_string()),
        area: None,
        director: None,
        actors: None,
        description: None,
        rating: None,
        status: None,
        tags: None,
        updated_at: None,
    }
}

#[async_trait::async_trait]
impl SourceAdapter for AlistAdapter {
    fn adapter_type(&self) -> &str {
        "alist"
    }

    async fn test_connection(&self, config: &SourceConfig) -> Result<bool, SourceError> {
        let (server_url, token, root_path) = Self::get_config(config)?;
        let body = AlistListRequest {
            dir: root_path,
            page: 1,
            per_page: 1,
        };
        let resp: AlistResponse<AlistListData> =
            self.post(server_url, token, "/api/fs/list", &body).await?;
        Ok(resp.code == 200)
    }

    async fn get_categories(&self, config: &SourceConfig) -> Result<Vec<Category>, SourceError> {
        let (server_url, token, root_path) = Self::get_config(config)?;
        let body = AlistListRequest {
            dir: root_path,
            page: 1,
            per_page: 1000,
        };
        let resp: AlistResponse<AlistListData> =
            self.post(server_url, token, "/api/fs/list", &body).await?;

        let data = resp
            .data
            .ok_or_else(|| SourceError::Parse("Missing data in Alist response".into()))?;

        let categories = data
            .content
            .unwrap_or_default()
            .into_iter()
            .filter(|f| f.is_dir)
            .map(|f| {
                let id = format!("{}/{}", root_path.trim_end_matches('/'), f.name);
                Category { id, name: f.name }
            })
            .collect();

        Ok(categories)
    }

    async fn get_video_list(
        &self,
        config: &SourceConfig,
        cat_id: &str,
        page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError> {
        let (server_url, token, _root_path) = Self::get_config(config)?;
        let body = AlistListRequest {
            dir: cat_id,
            page,
            per_page: PAGE_SIZE,
        };
        let resp: AlistResponse<AlistListData> =
            self.post(server_url, token, "/api/fs/list", &body).await?;

        let data = resp
            .data
            .ok_or_else(|| SourceError::Parse("Missing data in Alist response".into()))?;

        let all_files = data.content.unwrap_or_default();
        let video_files: Vec<AlistFile> = all_files
            .into_iter()
            .filter(|f| !f.is_dir && Self::is_video_file(&f.name))
            .collect();

        // Use the API's total (includes non-video files) for pagination
        // to avoid missing pages. The actual video count may be lower.
        let total = data.total;
        let items = video_files
            .iter()
            .map(|f| alist_file_to_video(f, cat_id, "alist"))
            .collect();

        Ok(PaginatedResult {
            items,
            page,
            page_size: PAGE_SIZE,
            total,
            has_more: page * PAGE_SIZE < total,
        })
    }

    async fn search(
        &self,
        config: &SourceConfig,
        keyword: &str,
        page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError> {
        let (server_url, token, root_path) = Self::get_config(config)?;
        let body = AlistSearchRequest {
            parent: root_path,
            keyword,
            page,
            per_page: PAGE_SIZE,
        };
        let resp: AlistResponse<AlistSearchData> = self
            .post(server_url, token, "/api/fs/search", &body)
            .await?;

        let data = resp
            .data
            .ok_or_else(|| SourceError::Parse("Missing data in Alist response".into()))?;

        let total = data.total;
        let items = data
            .content
            .unwrap_or_default()
            .iter()
            .filter(|f| !f.is_dir && Self::is_video_file(&f.name))
            .map(|f| alist_file_to_video(f, root_path, "alist"))
            .collect();

        Ok(PaginatedResult {
            items,
            page,
            page_size: PAGE_SIZE,
            total,
            has_more: page * PAGE_SIZE < total,
        })
    }

    async fn get_video_detail(
        &self,
        config: &SourceConfig,
        video_id: &str,
    ) -> Result<VideoDetail, SourceError> {
        let (server_url, token, _root_path) = Self::get_config(config)?;
        let body = AlistGetRequest { path: video_id };
        let resp: AlistResponse<AlistGetData> =
            self.post(server_url, token, "/api/fs/get", &body).await?;

        let data = resp
            .data
            .ok_or_else(|| SourceError::Parse("Missing data in Alist response".into()))?;

        let title = Self::file_name_from_path(video_id);
        let raw_url = data
            .raw_url
            .ok_or_else(|| SourceError::Parse("No raw_url in Alist get response".into()))?;

        let item = VideoItem {
            id: video_id.to_string(),
            source_id: "alist".to_string(),
            title,
            cover_url: data.file.thumb.clone(),
            year: None,
            video_type: Some("Video".to_string()),
            area: None,
            director: None,
            actors: None,
            description: None,
            rating: None,
            status: None,
            tags: None,
            updated_at: None,
        };

        let play_sources = vec![PlaySource {
            name: "Direct Play".to_string(),
            episodes: vec![Episode {
                name: "Play".to_string(),
                url: raw_url,
            }],
        }];

        Ok(VideoDetail { item, play_sources })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_video_file() {
        assert!(AlistAdapter::is_video_file("movie.mp4"));
        assert!(AlistAdapter::is_video_file("movie.MKV"));
        assert!(AlistAdapter::is_video_file("movie.avi"));
        assert!(AlistAdapter::is_video_file("movie.mov"));
        assert!(AlistAdapter::is_video_file("stream.m3u8"));
        assert!(AlistAdapter::is_video_file("video.flv"));
        assert!(AlistAdapter::is_video_file("video.wmv"));

        assert!(!AlistAdapter::is_video_file("photo.jpg"));
        assert!(!AlistAdapter::is_video_file("document.pdf"));
        assert!(!AlistAdapter::is_video_file("subtitle.srt"));
        assert!(!AlistAdapter::is_video_file("folder"));
    }

    #[test]
    fn test_file_name_from_path() {
        assert_eq!(
            AlistAdapter::file_name_from_path("/movies/movie.mp4"),
            "movie.mp4"
        );
        assert_eq!(AlistAdapter::file_name_from_path("movie.mp4"), "movie.mp4");
        assert_eq!(
            AlistAdapter::file_name_from_path("/deep/nested/path/video.mkv"),
            "video.mkv"
        );
    }

    #[test]
    fn test_alist_file_to_video() {
        let file = AlistFile {
            name: "test.mp4".to_string(),
            size: 1024,
            is_dir: false,
            modified: None,
            thumb: Some("https://example.com/thumb.jpg".to_string()),
            file_type: None,
        };
        let video = alist_file_to_video(&file, "/movies", "alist");
        assert_eq!(video.id, "/movies/test.mp4");
        assert_eq!(video.title, "test.mp4");
        assert_eq!(video.source_id, "alist");
        assert_eq!(
            video.cover_url,
            Some("https://example.com/thumb.jpg".to_string())
        );
    }
}
