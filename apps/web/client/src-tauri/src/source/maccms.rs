use super::traits::*;
use reqwest::Client;
use serde::{Deserialize, Deserializer};

/// Deserialize a field that can be either a number or a string representation of a number.
fn de_string_or_u32<'de, D>(deserializer: D) -> Result<Option<u32>, D::Error>
where
    D: Deserializer<'de>,
{
    use serde::de;
    let value = serde_json::Value::deserialize(deserializer)?;
    match &value {
        serde_json::Value::Number(n) => n
            .as_u64()
            .map(|v| Some(v as u32))
            .ok_or_else(|| de::Error::custom("invalid number")),
        serde_json::Value::String(s) => s
            .parse::<u32>()
            .map(Some)
            .map_err(|_| de::Error::custom(format!("cannot parse '{}' as u32", s))),
        serde_json::Value::Null => Ok(None),
        _ => Err(de::Error::custom("expected number or string")),
    }
}

/// Deserialize a u64 field that can be either a number or a string.
fn de_string_or_u64<'de, D>(deserializer: D) -> Result<u64, D::Error>
where
    D: Deserializer<'de>,
{
    use serde::de;
    let value = serde_json::Value::deserialize(deserializer)?;
    match &value {
        serde_json::Value::Number(n) => n
            .as_u64()
            .ok_or_else(|| de::Error::custom("invalid number")),
        serde_json::Value::String(s) => s
            .parse::<u64>()
            .map_err(|_| de::Error::custom(format!("cannot parse '{}' as u64", s))),
        _ => Err(de::Error::custom("expected number or string")),
    }
}

pub struct MacCMSAdapter {
    client: Client,
}

impl MacCMSAdapter {
    pub fn new() -> Self {
        let client = Client::builder()
            .user_agent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36")
            .timeout(std::time::Duration::from_secs(15))
            .danger_accept_invalid_certs(true)
            .build()
            .expect("Failed to build HTTP client");
        Self { client }
    }

    fn get_base_url(config: &SourceConfig) -> Result<&str, SourceError> {
        match config {
            SourceConfig::MacCMS { base_url, .. } => Ok(base_url),
            _ => Err(SourceError::Parse(
                "Invalid config type for MacCMS adapter".into(),
            )),
        }
    }

    async fn fetch_api(
        &self,
        base_url: &str,
        params: &[(&str, &str)],
    ) -> Result<MacCMSResponse, SourceError> {
        // base_url is the full API endpoint (e.g. https://example.com/api.php/provide/vod/)
        let url = if base_url.ends_with('/') {
            base_url.to_string()
        } else {
            format!("{}/", base_url)
        };
        let req = self.client.get(&url).query(params);

        let resp = req.send().await?;
        let status = resp.status();

        if status == 403 || status == 503 {
            let body = resp.text().await.unwrap_or_default();
            if body.contains("cf-challenge") || body.contains("Just a moment") {
                return Err(SourceError::CloudflareChallenge);
            }
            return Err(SourceError::Unavailable(format!("HTTP {}", status)));
        }

        if !status.is_success() {
            return Err(SourceError::Unavailable(format!("HTTP {}", status)));
        }

        let text = resp.text().await.map_err(SourceError::Network)?;
        serde_json::from_str::<MacCMSResponse>(&text).map_err(|e| {
            let preview: String = text.chars().take(200).collect();
            SourceError::Parse(format!("JSON parse error: {} (body: {:?})", e, preview))
        })
    }
}

impl Default for MacCMSAdapter {
    fn default() -> Self {
        Self::new()
    }
}

#[derive(Debug, Deserialize)]
struct MacCMSResponse {
    code: Option<i32>,
    #[allow(dead_code)]
    msg: Option<String>,
    list: Option<Vec<MacCMSVideo>>,
    #[allow(dead_code)]
    #[serde(default, deserialize_with = "de_string_or_u32")]
    page: Option<u32>,
    #[allow(dead_code)]
    #[serde(default, deserialize_with = "de_string_or_u32")]
    pagecount: Option<u32>,
    #[serde(default, deserialize_with = "de_string_or_u32")]
    limit: Option<u32>,
    #[serde(default, deserialize_with = "de_string_or_u32")]
    total: Option<u32>,
    class: Option<Vec<MacCMSClass>>,
}

#[derive(Debug, Deserialize)]
struct MacCMSVideo {
    #[serde(deserialize_with = "de_string_or_u64")]
    vod_id: u64,
    vod_name: String,
    vod_pic: Option<String>,
    vod_year: Option<String>,
    vod_area: Option<String>,
    vod_director: Option<String>,
    vod_actor: Option<String>,
    vod_content: Option<String>,
    vod_remarks: Option<String>,
    type_name: Option<String>,
    vod_play_from: Option<String>,
    vod_play_url: Option<String>,
    #[allow(dead_code)]
    vod_time: Option<String>,
    vod_class: Option<String>,
}

#[derive(Debug, Deserialize)]
struct MacCMSClass {
    type_id: u64,
    type_name: String,
}

fn parse_play_url(play_from: &str, play_url: &str) -> Vec<PlaySource> {
    // Both vod_play_from and vod_play_url use "$$$" to separate sources
    let sources: Vec<&str> = play_from.split("$$$").collect();
    let url_groups: Vec<&str> = play_url.split("$$$").collect();

    sources
        .iter()
        .zip(url_groups.iter())
        .map(|(name, urls)| {
            let episodes = urls
                .split('#')
                .enumerate()
                .filter_map(|(idx, ep)| {
                    let parts: Vec<&str> = ep.splitn(2, '$').collect();
                    if parts.len() == 2 && !parts[1].is_empty() {
                        Some(Episode {
                            name: parts[0].to_string(),
                            url: parts[1].to_string(),
                        })
                    } else if parts.len() == 1 && !parts[0].is_empty() {
                        Some(Episode {
                            name: format!("Episode {}", idx + 1),
                            url: parts[0].to_string(),
                        })
                    } else {
                        None
                    }
                })
                .collect();
            PlaySource {
                name: name.to_string(),
                episodes,
            }
        })
        .filter(|ps| !ps.episodes.is_empty())
        .collect()
}

fn video_from_maccms(v: &MacCMSVideo, source_id: &str) -> VideoItem {
    let actors = v.vod_actor.as_ref().map(|s| {
        s.split(',')
            .map(|a| a.trim().to_string())
            .filter(|a| !a.is_empty())
            .collect::<Vec<_>>()
    });
    let tags = v.vod_class.as_ref().map(|s| {
        s.split(',')
            .map(|t| t.trim().to_string())
            .filter(|t| !t.is_empty())
            .collect::<Vec<_>>()
    });

    VideoItem {
        id: v.vod_id.to_string(),
        source_id: source_id.to_string(),
        title: v.vod_name.clone(),
        cover_url: v.vod_pic.clone(),
        year: v.vod_year.as_ref().and_then(|y| y.parse().ok()),
        video_type: v.type_name.clone(),
        area: v.vod_area.clone(),
        director: v.vod_director.clone(),
        actors,
        description: v.vod_content.clone(),
        rating: None,
        status: v.vod_remarks.clone(),
        tags,
        updated_at: None,
    }
}

#[async_trait::async_trait]
impl SourceAdapter for MacCMSAdapter {
    fn adapter_type(&self) -> &str {
        "maccms"
    }

    async fn test_connection(&self, config: &SourceConfig) -> Result<bool, SourceError> {
        let base_url = Self::get_base_url(config)?;
        let resp = self
            .fetch_api(base_url, &[("ac", "list"), ("pg", "1")])
            .await?;
        Ok(resp.list.is_some() || resp.class.is_some())
    }

    async fn get_categories(&self, config: &SourceConfig) -> Result<Vec<Category>, SourceError> {
        let base_url = Self::get_base_url(config)?;
        let resp = self
            .fetch_api(base_url, &[("ac", "list"), ("pg", "1")])
            .await?;
        Ok(resp
            .class
            .unwrap_or_default()
            .into_iter()
            .map(|c| Category {
                id: c.type_id.to_string(),
                name: c.type_name,
            })
            .collect())
    }

    async fn get_video_list(
        &self,
        config: &SourceConfig,
        cat_id: &str,
        page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError> {
        let base_url = Self::get_base_url(config)?;
        let page_str = page.to_string();
        let resp = self
            .fetch_api(
                base_url,
                &[("ac", "detail"), ("t", cat_id), ("pg", &page_str)],
            )
            .await?;

        let source_id = "maccms";
        let items = resp
            .list
            .unwrap_or_default()
            .iter()
            .map(|v| video_from_maccms(v, source_id))
            .collect();
        let total = resp.total.unwrap_or(0);
        let page_size = resp.limit.unwrap_or(20);

        Ok(PaginatedResult {
            items,
            page,
            page_size,
            total,
            has_more: page * page_size < total,
        })
    }

    async fn search(
        &self,
        config: &SourceConfig,
        keyword: &str,
        page: u32,
    ) -> Result<PaginatedResult<VideoItem>, SourceError> {
        let base_url = Self::get_base_url(config)?;
        let page_str = page.to_string();
        let resp = self
            .fetch_api(
                base_url,
                &[("ac", "detail"), ("wd", keyword), ("pg", &page_str)],
            )
            .await?;

        let source_id = "maccms";
        let items = resp
            .list
            .unwrap_or_default()
            .iter()
            .map(|v| video_from_maccms(v, source_id))
            .collect();
        let total = resp.total.unwrap_or(0);
        let page_size = resp.limit.unwrap_or(20);

        Ok(PaginatedResult {
            items,
            page,
            page_size,
            total,
            has_more: page * page_size < total,
        })
    }

    async fn get_video_detail(
        &self,
        config: &SourceConfig,
        video_id: &str,
    ) -> Result<VideoDetail, SourceError> {
        let base_url = Self::get_base_url(config)?;
        let resp = self
            .fetch_api(base_url, &[("ac", "detail"), ("ids", video_id)])
            .await?;

        let videos = resp.list.unwrap_or_default();
        let video = videos
            .first()
            .ok_or_else(|| SourceError::Parse("Video not found".into()))?;

        let source_id = "maccms";
        let item = video_from_maccms(video, source_id);
        let play_sources = match (&video.vod_play_from, &video.vod_play_url) {
            (Some(from), Some(url)) => parse_play_url(from, url),
            _ => vec![],
        };

        Ok(VideoDetail { item, play_sources })
    }
}
