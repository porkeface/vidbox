use axum::{
    extract::Query,
    http::{HeaderMap, StatusCode},
    response::{IntoResponse, Response},
};
use serde::Deserialize;

#[derive(Deserialize)]
pub struct ProxyQuery {
    pub url: String,
    pub referer: Option<String>,
}

/// GET /proxy?url=<video_url>&referer=<optional_referer>
/// Proxies video streams from CDNs that require specific headers.
/// For .m3u8 files, rewrites segment URLs to also go through the proxy.
pub async fn proxy_stream(Query(query): Query<ProxyQuery>) -> Result<Response, StatusCode> {
    let url = &query.url;

    // Validate URL is HTTP(S)
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err(StatusCode::BAD_REQUEST);
    }

    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::limited(5))
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut req = client
        .get(url)
        .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36");

    // Add referer if provided, otherwise use the URL's origin
    if let Some(ref referer) = query.referer {
        req = req.header("Referer", referer.as_str());
    } else if let Ok(parsed) = url::Url::parse(url) {
        if let Some(host) = parsed.host_str() {
            let origin = format!("{}://{}", parsed.scheme(), host);
            req = req.header("Referer", format!("{}/", origin));
        }
    }

    let resp = req.send().await.map_err(|_| StatusCode::BAD_GATEWAY)?;

    if !resp.status().is_success() {
        return Err(StatusCode::BAD_GATEWAY);
    }

    let mut headers = HeaderMap::new();

    // Determine content type
    let is_m3u8 = url.ends_with(".m3u8") || url.contains(".m3u8?");
    if let Some(ct) = resp.headers().get("content-type") {
        headers.insert("content-type", ct.clone());
    } else if is_m3u8 {
        headers.insert("content-type", "application/vnd.apple.mpegurl".parse().unwrap());
    } else if url.ends_with(".ts") || url.contains(".ts?") {
        headers.insert("content-type", "video/mp2t".parse().unwrap());
    } else {
        headers.insert("content-type", "application/octet-stream".parse().unwrap());
    }

    // CORS headers
    headers.insert("access-control-allow-origin", "*".parse().unwrap());
    headers.insert("access-control-allow-headers", "*".parse().unwrap());

    let body_bytes = resp
        .bytes()
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // For m3u8 files, rewrite segment URLs to go through proxy
    if is_m3u8 {
        let text = String::from_utf8_lossy(&body_bytes);
        let base_url = url::Url::parse(url).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        let mut rewritten = String::with_capacity(text.len());

        for line in text.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                // Keep comments and tags as-is, but rewrite URI attributes
                if let Some(uri_start) = trimmed.find("URI=\"") {
                    let uri_value_start = uri_start + 5;
                    if let Some(uri_end) = trimmed[uri_value_start..].find('"') {
                        let uri = &trimmed[uri_value_start..uri_value_start + uri_end];
                        let abs_url = resolve_url(&base_url, uri);
                        let proxy_url = format!("/api/proxy?url={}", urlencoding::encode(&abs_url));
                        rewritten.push_str(&trimmed[..uri_value_start]);
                        rewritten.push_str(&proxy_url);
                        rewritten.push_str(&trimmed[uri_value_start + uri_end..]);
                        rewritten.push('\n');
                        continue;
                    }
                }
                rewritten.push_str(line);
                rewritten.push('\n');
            } else {
                // This is a segment or playlist URL - rewrite it
                let abs_url = resolve_url(&base_url, trimmed);
                let proxy_url = format!("/api/proxy?url={}", urlencoding::encode(&abs_url));
                rewritten.push_str(&proxy_url);
                rewritten.push('\n');
            }
        }

        headers.insert("content-type", "application/vnd.apple.mpegurl".parse().unwrap());
        Ok((StatusCode::OK, headers, rewritten.into_bytes()).into_response())
    } else {
        Ok((StatusCode::OK, headers, body_bytes).into_response())
    }
}

/// Resolve a potentially relative URL against a base URL.
fn resolve_url(base: &url::Url, relative: &str) -> String {
    if relative.starts_with("http://") || relative.starts_with("https://") {
        relative.to_string()
    } else if let Ok(resolved) = base.join(relative) {
        resolved.to_string()
    } else {
        relative.to_string()
    }
}
