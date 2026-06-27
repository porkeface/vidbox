use super::traits::*;
use crate::error::SourceError;
use reqwest::Client;
use serde::Deserialize;

const PAGE_SIZE: u32 = 20;

pub struct EmbyAdapter {
    client: Client,
}

impl EmbyAdapter {
    pub fn new() -> Self {
        let client = Client::builder()
            .timeout(std::time::Duration::from_secs(15))
            .build()
            .expect("Failed to build HTTP client");
        Self { client }
    }

    fn get_config(config: &SourceConfig) -> Result<(&str, &str, &str), SourceError> {
        match config {
            SourceConfig::Emby {
                server_url,
                api_key,
                user_id,
            } => Ok((server_url, api_key, user_id)),
            SourceConfig::Jellyfin {
                server_url,
                api_key,
                user_id,
            } => Ok((server_url, api_key, user_id)),
            _ => Err(SourceError::Parse(
                "Invalid config type for Emby/Jellyfin adapter".into(),
            )),
        }
    }

    async fn get<T: serde::de::DeserializeOwned>(
        &self,
        server_url: &str,
        api_key: &str,
        path: &str,
    ) -> Result<T, SourceError> {
        let url = format!("{}{}", server_url, path);
        let resp = self
            .client
            .get(&url)
            .header("X-Emby-Token", api_key)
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
}

impl Default for EmbyAdapter {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Deserialize)]
struct EmbySystemInfo {
    #[allow(dead_code)]
    server_name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct EmbyVirtualFolder {
    name: Option<String>,
    #[serde(rename = "CollectionType")]
    collection_type: Option<String>,
    #[serde(rename = "ItemId")]
    item_id: Option<String>,
}

#[derive(Debug, Deserialize)]
struct EmbyItemsResponse {
    #[serde(rename = "TotalRecordCount")]
    total_record_count: Option<u32>,
    #[serde(rename = "Items")]
    items: Option<Vec<EmbyItem>>,
}

#[derive(Debug, Deserialize)]
struct EmbyItem {
    #[serde(rename = "Id")]
    id: String,
    #[serde(rename = "Name")]
    name: Option<String>,
    #[serde(rename = "Type")]
    item_type: Option<String>,
    #[serde(rename = "Overview")]
    overview: Option<String>,
    #[serde(rename = "ProductionYear")]
    production_year: Option<u32>,
    #[serde(rename = "OfficialRating")]
    official_rating: Option<String>,
    #[serde(rename = "CommunityRating")]
    community_rating: Option<f64>,
    #[serde(rename = "Genres")]
    genres: Option<Vec<String>>,
    #[serde(rename = "Studios")]
    studios: Option<Vec<EmbyStudio>>,
    #[serde(rename = "People")]
    people: Option<Vec<EmbyPerson>>,
    #[serde(rename = "ImageTags")]
    image_tags: Option<serde_json::Value>,
    #[serde(rename = "SeriesName")]
    series_name: Option<String>,
    #[serde(rename = "Status")]
    status: Option<String>,
}

#[derive(Debug, Deserialize)]
struct EmbyStudio {
    #[serde(rename = "Name")]
    name: String,
}

#[derive(Debug, Deserialize)]
struct EmbyPerson {
    #[serde(rename = "Name")]
    name: String,
    #[serde(rename = "Type")]
    person_type: Option<String>,
}

fn get_primary_image_url(server_url: &str, item_id: &str) -> Option<String> {
    Some(format!("{}/Items/{}/Images/Primary", server_url, item_id))
}

fn emby_to_video(item: &EmbyItem, source_id: &str, server_url: &str) -> VideoItem {
    let title = item.name.clone().unwrap_or_else(|| "Untitled".to_string());

    let cover_url = if item.image_tags.is_some() {
        get_primary_image_url(server_url, &item.id)
    } else {
        None
    };

    let director = item.people.as_ref().and_then(|people| {
        people
            .iter()
            .find(|p| p.person_type.as_deref() == Some("Director"))
            .map(|p| p.name.clone())
    });

    let actors = item.people.as_ref().map(|people| {
        people
            .iter()
            .filter(|p| p.person_type.as_deref() == Some("Actor"))
            .map(|p| p.name.clone())
            .collect::<Vec<_>>()
    });

    let tags = item.genres.clone();

    let video_type = item
        .item_type
        .as_ref()
        .map(|t| match t.as_str() {
            "Movie" => "Movie".to_string(),
            "Series" => "TV Series".to_string(),
            "Episode" => "Episode".to_string(),
            other => other.to_string(),
        })
        .or_else(|| Some("Unknown".to_string()));

    let area = item
        .studios
        .as_ref()
        .and_then(|studios| studios.first().map(|s| s.name.clone()));

    VideoItem {
        id: item.id.clone(),
        source_id: source_id.to_string(),
        title,
        cover_url,
        year: item.production_year,
        video_type,
        area,
        director,
        actors,
        description: item.overview.clone(),
        rating: item.community_rating,
        status: item.status.clone(),
        tags,
        updated_at: None,
    }
}

#[async_trait::async_trait]
impl SourceAdapter for EmbyAdapter {
    fn adapter_type(&self) -> &str {
        "emby"
    }

    async fn test_connection(&self, config: &SourceConfig) -> Result<bool, SourceError> {
        let (server_url, api_key, _user_id) = Self::get_config(config)?;
        let _info: EmbySystemInfo = self.get(server_url, api_key, "/System/Info/Public").await?;
        Ok(true)
    }

    async fn get_categories(&self, config: &SourceConfig) -> Result<Vec<Category>, SourceError> {
        let (server_url, api_key, _user_id) = Self::get_config(config)?;
        let folders: Vec<EmbyVirtualFolder> = self
            .get(server_url, api_key, "/Library/VirtualFolders")
            .await?;

        Ok(folders
            .into_iter()
            .filter(|f| {
                matches!(
                    f.collection_type.as_deref(),
                    Some("movies") | Some("tvshows")
                )
            })
            .filter_map(|f| {
                Some(Category {
                    id: f.item_id?,
                    name: f.name.unwrap_or_else(|| "Untitled".to_string()),
                })
            })
            .collect())
    }

    async fn get_video_list(
        &self,
        config: &SourceConfig,
        cat_id: &str,
        page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError> {
        let (server_url, api_key, user_id) = Self::get_config(config)?;
        let start_index = (page.saturating_sub(1)) * PAGE_SIZE;
        let path = format!(
            "/Users/{}/Items?IncludeItemTypes=Movie,Series&Recursive=true&ParentId={}&StartIndex={}&Limit={}",
            user_id, cat_id, start_index, PAGE_SIZE
        );

        let resp: EmbyItemsResponse = self.get(server_url, api_key, &path).await?;
        let total = resp.total_record_count.unwrap_or(0);
        let items = resp
            .items
            .unwrap_or_default()
            .iter()
            .map(|item| emby_to_video(item, "emby", server_url))
            .collect();

        Ok(PaginatedResult {
            items,
            page,
            page_size: PAGE_SIZE,
            total,
            has_more: start_index + PAGE_SIZE < total,
        })
    }

    async fn search(
        &self,
        config: &SourceConfig,
        keyword: &str,
        page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError> {
        let (server_url, api_key, user_id) = Self::get_config(config)?;
        let start_index = (page.saturating_sub(1)) * PAGE_SIZE;
        let encoded_keyword = urlencoding::encode(keyword);
        let path = format!(
            "/Users/{}/Items?SearchTerm={}&IncludeItemTypes=Movie,Series&Recursive=true&StartIndex={}&Limit={}",
            user_id, encoded_keyword, start_index, PAGE_SIZE
        );

        let resp: EmbyItemsResponse = self.get(server_url, api_key, &path).await?;
        let total = resp.total_record_count.unwrap_or(0);
        let items = resp
            .items
            .unwrap_or_default()
            .iter()
            .map(|item| emby_to_video(item, "emby", server_url))
            .collect();

        Ok(PaginatedResult {
            items,
            page,
            page_size: PAGE_SIZE,
            total,
            has_more: start_index + PAGE_SIZE < total,
        })
    }

    async fn get_video_detail(
        &self,
        config: &SourceConfig,
        video_id: &str,
    ) -> Result<VideoDetail, SourceError> {
        let (server_url, api_key, user_id) = Self::get_config(config)?;
        let path = format!("/Users/{}/Items/{}", user_id, video_id);

        let item: EmbyItem = self.get(server_url, api_key, &path).await?;
        let video = emby_to_video(&item, "emby", server_url);

        let stream_url = format!("{}/Videos/{}/stream?static=true", server_url, video_id);

        let play_sources = vec![PlaySource {
            name: "Direct Play".to_string(),
            episodes: vec![Episode {
                name: "Play".to_string(),
                url: stream_url,
            }],
        }];

        Ok(VideoDetail {
            item: video,
            play_sources,
        })
    }
}
