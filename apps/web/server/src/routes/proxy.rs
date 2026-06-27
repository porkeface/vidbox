use axum::{
    body::Body,
    extract::Query,
    http::{HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
};
use serde::Deserialize;

use crate::util::validate_external_url;

#[derive(Deserialize)]
pub struct ProxyQuery {
    pub url: String,
    pub referer: Option<String>,
    pub download: Option<bool>,
    pub filename: Option<String>,
}

/// GET /proxy?url=<video_url>&referer=<optional_referer>&download=<optional_bool>&filename=<optional_filename>
/// Proxies video streams from CDNs that require specific headers.
/// For .m3u8 files, rewrites segment URLs to also go through the proxy.
pub async fn proxy_stream(
    Query(query): Query<ProxyQuery>,
    headers: HeaderMap,
) -> Result<Response, StatusCode> {
    let url = &query.url;

    // Validate URL is external and not SSRF
    validate_external_url(url).map_err(|_| StatusCode::BAD_REQUEST)?;

    // Detect m3u8 by checking the URL path (handle URL-encoded URLs too)
    let decoded_url = urlencoding::decode(url).unwrap_or_default();
    let check_url = if decoded_url.starts_with("http") {
        decoded_url.as_ref()
    } else {
        url
    };
    let is_m3u8 = check_url.ends_with(".m3u8")
        || check_url.contains(".m3u8?")
        || check_url.contains(".m3u8&");

    let mut builder = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::limited(5))
        .timeout(std::time::Duration::from_secs(30));

    // If VIDBOX_NO_PROXY is set, disable proxy for streaming
    if std::env::var("VIDBOX_NO_PROXY").unwrap_or_default() == "true" {
        builder = builder.no_proxy();
    } else if let Ok(proxy_url) = std::env::var("VIDBOX_HTTP_PROXY") {
        // Use explicit proxy if set
        if let Ok(proxy) = reqwest::Proxy::all(&proxy_url) {
            builder = builder.proxy(proxy);
        }
    }

    let client = builder.build().map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut req = client
        .get(url)
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        )
        .header("Accept", "*/*")
        .header("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8");

    // Forward range header if present in client request
    if let Some(range) = headers.get("range") {
        req = req.header("Range", range);
    }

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

    let mut final_url = resp.url().clone();
    let mut upstream_status = resp.status();
    let mut upstream_headers = resp.headers().clone();
    let mut response_headers = HeaderMap::new();

    // CORS headers
    response_headers.insert("access-control-allow-origin", "*".parse().unwrap());
    response_headers.insert("access-control-allow-headers", "*".parse().unwrap());
    response_headers.insert("access-control-expose-headers", "*".parse().unwrap());

    // Force attachment download if requested
    if query.download.unwrap_or(false) {
        if let Some(ref filename) = query.filename {
            let encoded_filename = urlencoding::encode(filename);
            let content_disp = format!("attachment; filename*=UTF-8''{}", encoded_filename);
            if let Ok(hdr_val) = content_disp.parse() {
                response_headers.insert("content-disposition", hdr_val);
            }
        } else {
            response_headers.insert("content-disposition", "attachment".parse().unwrap());
        }
    }

    // Forward Range-related response headers back to client
    if let Some(cr) = upstream_headers.get("content-range") {
        response_headers.insert("content-range", cr.clone());
    }
    if let Some(ar) = upstream_headers.get("accept-ranges") {
        response_headers.insert("accept-ranges", ar.clone());
    }

    // For non-m3u8 content, stream directly without buffering
    // First, check if this is an m3u8 by looking at content-type or URL
    let content_type_str = upstream_headers
        .get("content-type")
        .and_then(|h| h.to_str().ok())
        .unwrap_or("")
        .to_string();

    let is_likely_m3u8 = is_m3u8
        || content_type_str.contains("mpegurl")
        || content_type_str.contains("m3u8")
        || content_type_str.contains("text/plain");

    if !is_likely_m3u8 {
        // Stream TS segments, MP4, etc. directly without buffering
        let mut response_headers = HeaderMap::new();

        // CORS headers
        response_headers.insert("access-control-allow-origin", "*".parse().unwrap());
        response_headers.insert("access-control-allow-headers", "*".parse().unwrap());
        response_headers.insert("access-control-expose-headers", "*".parse().unwrap());

        // Forward Range-related response headers
        if let Some(cr) = upstream_headers.get("content-range") {
            response_headers.insert("content-range", cr.clone());
        }
        if let Some(ar) = upstream_headers.get("accept-ranges") {
            response_headers.insert("accept-ranges", ar.clone());
        }
        if let Some(cl) = upstream_headers.get("content-length") {
            response_headers.insert("content-length", cl.clone());
        }
        if let Some(ct) = upstream_headers.get("content-type") {
            response_headers.insert("content-type", ct.clone());
        } else {
            response_headers.insert("content-type", "application/octet-stream".parse().unwrap());
        }

        // Force attachment download if requested
        if query.download.unwrap_or(false) {
            if let Some(ref filename) = query.filename {
                let encoded_filename = urlencoding::encode(filename);
                let content_disp = format!("attachment; filename*=UTF-8''{}", encoded_filename);
                if let Ok(hdr_val) = content_disp.parse() {
                    response_headers.insert("content-disposition", hdr_val);
                }
            } else {
                response_headers.insert("content-disposition", "attachment".parse().unwrap());
            }
        }

        // Stream the response body directly
        let stream = resp.bytes_stream();
        return Ok((upstream_status, response_headers, Body::from_stream(stream)).into_response());
    }

    // For m3u8, we need to buffer and rewrite URLs
    let mut body_bytes = resp
        .bytes()
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // If the response is HTML, it might be a player page. Try to extract the real m3u8.
    let content_type_str = upstream_headers.get("content-type")
        .and_then(|h| h.to_str().ok())
        .unwrap_or("");
    let is_html = content_type_str.contains("text/html")
        || body_bytes.starts_with(b"<!DOCTYPE")
        || body_bytes.starts_with(b"<!doctype")
        || body_bytes.starts_with(b"<html");

    if is_html {
        let html_text = String::from_utf8_lossy(&body_bytes);
        if let Some(m3u8_url_str) = extract_m3u8_from_html(&html_text) {
            let m3u8_abs_url = resolve_url(&final_url, &m3u8_url_str);
            tracing::info!("Extracted m3u8 URL from HTML: {}", m3u8_abs_url);

            let mut req = client
                .get(&m3u8_abs_url)
                .header(
                    "User-Agent",
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                )
                .header("Accept", "*/*")
                .header("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8");

            if let Some(ref referer) = query.referer {
                req = req.header("Referer", referer.as_str());
            } else if let Ok(parsed) = url::Url::parse(&m3u8_abs_url) {
                if let Some(host) = parsed.host_str() {
                    let origin = format!("{}://{}", parsed.scheme(), host);
                    req = req.header("Referer", format!("{}/", origin));
                }
            }

            if let Ok(resp) = req.send().await {
                if resp.status().is_success() {
                    final_url = resp.url().clone();
                    upstream_status = resp.status();
                    upstream_headers = resp.headers().clone();
                    if let Ok(bytes) = resp.bytes().await {
                        body_bytes = bytes;
                    }
                }
            }
        }
    }

    // Double-check: sniff the content to see if it's actually m3u8
    // (even if URL didn't look like m3u8, the content might be)
    // IMPORTANT: If the URL looks like m3u8 but the response is HTML (e.g. 404 page),
    // treat it as an error, not as m3u8 content.
    let content_is_html = body_bytes.starts_with(b"<!DOCTYPE")
        || body_bytes.starts_with(b"<!doctype")
        || body_bytes.starts_with(b"<html")
        || body_bytes.starts_with(b"<HTML");

    let content_is_m3u8 = if content_is_html && is_m3u8 {
        // URL looks like m3u8 but response is HTML - this is an error (e.g. 404)
        false
    } else {
        is_m3u8 || {
            let sniff = std::str::from_utf8(&body_bytes[..body_bytes.len().min(20)])
                .unwrap_or("")
                .trim_start();
            sniff.starts_with("#EXTM3U") || sniff.starts_with("#EXT")
        }
    };

    if content_is_m3u8 {
        // It's an m3u8 playlist — rewrite segment URLs
        let text = String::from_utf8_lossy(&body_bytes);
        let base_url = final_url;

        let playlist_referer = if let Some(ref referer) = query.referer {
            Some(referer.clone())
        } else {
            base_url.host_str().map(|host| format!("{}://{}/", base_url.scheme(), host))
        };

        let rewritten = rewrite_m3u8_urls(&text, &base_url, playlist_referer.as_deref());

        response_headers.insert(
            "content-type",
            "application/vnd.apple.mpegurl; charset=utf-8"
                .parse()
                .unwrap(),
        );
        response_headers.insert("cache-control", "no-cache".parse().unwrap());

        Ok((upstream_status, response_headers, rewritten.into_bytes()).into_response())
    } else {
        // Should not reach here - non-m3u8 should have been streamed above
        // But as a fallback, serve as-is
        response_headers.insert(
            "content-type",
            upstream_headers
                .get("content-type")
                .cloned()
                .unwrap_or_else(|| "application/octet-stream".parse().unwrap()),
        );
        Ok((upstream_status, response_headers, body_bytes).into_response())
    }
}

/// Rewrite all URLs inside an m3u8 playlist to go through the proxy.
fn rewrite_m3u8_urls(text: &str, base_url: &url::Url, referer: Option<&str>) -> String {
    let mut rewritten = String::with_capacity(text.len() * 2);

    for line in text.lines() {
        let trimmed = line.trim();

        if trimmed.is_empty() {
            rewritten.push('\n');
            continue;
        }

        if trimmed.starts_with('#') {
            // It's a tag or comment line. If it contains a URI attribute, rewrite it.
            if trimmed.contains("URI=\"") {
                if let Some(new_line) = rewrite_uri_attribute(trimmed, base_url, referer) {
                    rewritten.push_str(&new_line);
                    rewritten.push('\n');
                    continue;
                }
            }
            rewritten.push_str(line);
            rewritten.push('\n');
            continue;
        }

        // It does not start with '#' and is not empty. Therefore, it is a URI.
        // If it is already rewritten (e.g. starts with /api/proxy), don't rewrite it again.
        if trimmed.starts_with("/api/proxy") || trimmed.contains("/api/proxy?url=") {
            rewritten.push_str(line);
            rewritten.push('\n');
            continue;
        }

        let abs_url = resolve_url(base_url, trimmed);
        let mut proxy_url = format!("/api/proxy?url={}", urlencoding::encode(&abs_url));
        if let Some(ref_val) = referer {
            proxy_url.push_str("&referer=");
            proxy_url.push_str(&urlencoding::encode(ref_val));
        }
        rewritten.push_str(&proxy_url);
        rewritten.push('\n');
    }

    rewritten
}

/// Find and rewrite a URI="..." attribute in a tag line.
fn rewrite_uri_attribute(line: &str, base_url: &url::Url, referer: Option<&str>) -> Option<String> {
    let uri_start = line.find("URI=\"")? + 5;
    let uri_end = line[uri_start..].find('"')? + uri_start;
    let uri = &line[uri_start..uri_end];

    // If already rewritten, don't rewrite
    if uri.starts_with("/api/proxy") || uri.contains("/api/proxy?url=") {
        return None;
    }

    let abs_url = resolve_url(base_url, uri);
    let mut proxy_url = format!("/api/proxy?url={}", urlencoding::encode(&abs_url));
    if let Some(ref_val) = referer {
        proxy_url.push_str("&referer=");
        proxy_url.push_str(&urlencoding::encode(ref_val));
    }

    let mut result = String::with_capacity(line.len() + proxy_url.len());
    result.push_str(&line[..uri_start]);
    result.push_str(&proxy_url);
    result.push_str(&line[uri_end..]);
    Some(result)
}

/// Sniff and extract a `.m3u8` URL from HTML text, if present.
fn extract_m3u8_from_html(html: &str) -> Option<String> {
    // Find the first occurrence of ".m3u8"
    let index = html.find(".m3u8")?;

    // Scan backwards to find the start of the URL (delimited by quote or whitespace/bracket)
    let start_candidates = ['"', '\'', '`', ' ', '\t', '\n', '>', '='];
    let start = html[..index].rfind(|c| start_candidates.contains(&c))?;
    let start_idx = start + 1;

    // Get the delimiter
    let delimiter = html.as_bytes().get(start).map(|&b| b as char)?;
    let end_idx = if delimiter == '"' || delimiter == '\'' || delimiter == '`' {
        // Find the next occurrence of the delimiter
        html[start_idx..].find(delimiter).map(|idx| start_idx + idx)?
    } else {
        // Fallback: scan for any whitespace or angle bracket
        let end = html[index..].find(|c| [' ', '\t', '\n', '<', '>', ';'].contains(&c))?;
        index + end
    };

    let candidate = html[start_idx..end_idx].trim().to_string();
    if !candidate.is_empty() {
        Some(candidate)
    } else {
        None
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

/// Parse HTTP Range header value.
fn parse_range(range_str: &str, total_length: usize) -> Option<(usize, usize)> {
    if !range_str.starts_with("bytes=") {
        return None;
    }
    let range_val = &range_str[6..];
    let parts: Vec<&str> = range_val.split('-').collect();
    if parts.len() != 2 {
        return None;
    }
    let start_str = parts[0].trim();
    let end_str = parts[1].trim();

    if start_str.is_empty() && end_str.is_empty() {
        return None;
    }

    if start_str.is_empty() {
        // Suffix range: -num (last num bytes)
        let suffix_len = end_str.parse::<usize>().ok()?;
        let start = total_length.saturating_sub(suffix_len);
        Some((start, total_length))
    } else if end_str.is_empty() {
        // Range: num- (from num to end)
        let start = start_str.parse::<usize>().ok()?;
        if start >= total_length {
            return None;
        }
        Some((start, total_length))
    } else {
        // Range: num-num (from num to num inclusive)
        let start = start_str.parse::<usize>().ok()?;
        let mut end = end_str.parse::<usize>().ok()?;
        if start >= total_length {
            return None;
        }
        if end >= total_length {
            end = total_length - 1;
        }
        if start > end {
            return None;
        }
        Some((start, end + 1))
    }
}

/// GET /image-proxy?url=<image_url>
/// Proxies cover images to avoid CORS issues in the browser.
pub async fn image_proxy(
    Query(query): Query<ProxyQuery>,
) -> Result<Response, StatusCode> {
    let url = &query.url;

    validate_external_url(url).map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut builder = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10));

    // Use proxy if configured
    if let Ok(proxy_url) = std::env::var("VIDBOX_HTTP_PROXY") {
        if let Ok(proxy) = reqwest::Proxy::all(&proxy_url) {
            builder = builder.proxy(proxy);
        }
    }

    let client = builder.build().map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let resp = client
        .get(url)
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        )
        .header("Accept", "image/webp,image/apng,image/*,*/*;q=0.8")
        .send()
        .await
        .map_err(|_| StatusCode::BAD_GATEWAY)?;

    let status = resp.status();
    if !status.is_success() {
        return Err(StatusCode::from_u16(status.as_u16()).unwrap_or(StatusCode::BAD_GATEWAY));
    }

    let content_type = resp
        .headers()
        .get("content-type")
        .and_then(|h| h.to_str().ok())
        .unwrap_or("image/jpeg")
        .to_string();

    let body = resp.bytes().await.map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let mut headers = HeaderMap::new();
    headers.insert("content-type", content_type.parse().unwrap_or(HeaderValue::from_static("image/jpeg")));
    headers.insert("access-control-allow-origin", "*".parse().unwrap());
    headers.insert("cache-control", "public, max-age=86400".parse().unwrap());

    Ok((StatusCode::OK, headers, body).into_response())
}

#[cfg(test)]
mod tests {
    use super::*;
    use url::Url;

    #[test]
    fn test_resolve_url() {
        let base = Url::parse("https://example.com/path/index.m3u8").unwrap();
        assert_eq!(resolve_url(&base, "segment.ts"), "https://example.com/path/segment.ts");
        assert_eq!(resolve_url(&base, "/absolute.ts"), "https://example.com/absolute.ts");
        assert_eq!(resolve_url(&base, "https://other.com/segment.ts"), "https://other.com/segment.ts");
        assert_eq!(resolve_url(&base, "//proto.com/segment.ts"), "https://proto.com/segment.ts");
    }

    #[test]
    fn test_extract_m3u8_from_html() {
        let html_single_quote = r#"var main = '/20260528/index.m3u8?sign=123';"#;
        assert_eq!(
            extract_m3u8_from_html(html_single_quote),
            Some("/20260528/index.m3u8?sign=123".to_string())
        );

        let html_double_quote = r#"var main = "/20260528/index.m3u8?sign=123";"#;
        assert_eq!(
            extract_m3u8_from_html(html_double_quote),
            Some("/20260528/index.m3u8?sign=123".to_string())
        );

        let html_no_quote = r#"<a href=/20260528/index.m3u8>link</a>"#;
        assert_eq!(
            extract_m3u8_from_html(html_no_quote),
            Some("/20260528/index.m3u8".to_string())
        );
    }

    #[test]
    fn test_rewrite_m3u8_urls() {
        let base = Url::parse("https://example.com/path/index.m3u8").unwrap();
        let m3u8 = "#EXTM3U\n\
                    #EXT-X-VERSION:3\n\
                    #EXT-X-KEY:METHOD=AES-128,URI=\"key.key\"\n\
                    #EXT-X-MAP:URI=\"init.mp4\"\n\
                    #EXTINF:4.000000,\n\
                    segment_0.ts\n\
                    #EXT-X-BYTERANGE:12345@56789\n\
                    segment_1.ts?token=123\n\
                    https://other.com/segment_2.ts\n";

        let rewritten = rewrite_m3u8_urls(m3u8, &base, Some("https://referer.com"));

        // Assert keys and maps are rewritten with referer
        assert!(rewritten.contains("URI=\"/api/proxy?url=https%3A%2F%2Fexample.com%2Fpath%2Fkey.key&referer=https%3A%2F%2Freferer.com\""));
        assert!(rewritten.contains("URI=\"/api/proxy?url=https%3A%2F%2Fexample.com%2Fpath%2Finit.mp4&referer=https%3A%2F%2Freferer.com\""));

        // Assert segments are rewritten with referer
        assert!(rewritten.contains("/api/proxy?url=https%3A%2F%2Fexample.com%2Fpath%2Fsegment_0.ts&referer=https%3A%2F%2Freferer.com"));
        assert!(rewritten.contains("/api/proxy?url=https%3A%2F%2Fexample.com%2Fpath%2Fsegment_1.ts%3Ftoken%3D123&referer=https%3A%2F%2Freferer.com"));
        assert!(rewritten.contains("/api/proxy?url=https%3A%2F%2Fother.com%2Fsegment_2.ts&referer=https%3A%2F%2Freferer.com"));
    }

    #[test]
    fn test_parse_range() {
        assert_eq!(parse_range("bytes=10-20", 100), Some((10, 21)));
        assert_eq!(parse_range("bytes=10-", 100), Some((10, 100)));
        assert_eq!(parse_range("bytes=-20", 100), Some((80, 100)));
        assert_eq!(parse_range("bytes=100-", 100), None);
        assert_eq!(parse_range("bytes=10-200", 100), Some((10, 100)));
        assert_eq!(parse_range("bytes=invalid", 100), None);
    }
}
