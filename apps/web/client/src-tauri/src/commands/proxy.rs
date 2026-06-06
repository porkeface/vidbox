use serde::Serialize;

use crate::error::CommandError;

/// Result of a proxy fetch - either text (m3u8) or binary (TS/MP4 segments)
#[derive(Serialize)]
#[serde(tag = "type")]
pub enum ProxyResult {
    #[serde(rename = "text")]
    Text {
        content: String,
        content_type: String,
    },
    #[serde(rename = "binary")]
    Binary {
        data: Vec<u8>,
        content_type: String,
    },
}

/// Proxy fetch command for Tauri.
///
/// Fetches the upstream URL and returns either rewritten m3u8 text or raw binary data.
/// This replaces the Axum streaming proxy with a request-response model suitable for Tauri IPC.
#[tauri::command]
pub async fn proxy_fetch(
    url: String,
    referer: Option<String>,
    _is_download: Option<bool>,
) -> Result<ProxyResult, CommandError> {
    // Validate URL is HTTP(S)
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err(CommandError::BadRequest("Only HTTP/HTTPS URLs are allowed".to_string()));
    }

    // Detect m3u8 by checking the URL path (handle URL-encoded URLs too)
    let decoded_url = urlencoding::decode(&url).unwrap_or_default();
    let check_url = if decoded_url.starts_with("http") {
        decoded_url.as_ref()
    } else {
        url.as_str()
    };
    let is_m3u8 = check_url.ends_with(".m3u8")
        || check_url.contains(".m3u8?")
        || check_url.contains(".m3u8&");

    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::limited(5))
        .timeout(std::time::Duration::from_secs(30))
        .no_proxy()
        .build()
        .map_err(|e| CommandError::Internal(format!("Failed to build HTTP client: {}", e)))?;

    let mut req = client
        .get(&url)
        .header(
            "User-Agent",
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        )
        .header("Accept", "*/*")
        .header("Accept-Language", "zh-CN,zh;q=0.9,en;q=0.8");

    // Add referer if provided, otherwise use the URL's origin
    if let Some(ref referer) = referer {
        req = req.header("Referer", referer.as_str());
    } else if let Ok(parsed) = url::Url::parse(&url) {
        if let Some(host) = parsed.host_str() {
            let origin = format!("{}://{}", parsed.scheme(), host);
            req = req.header("Referer", format!("{}/", origin));
        }
    }

    let resp = req
        .send()
        .await
        .map_err(|e| CommandError::Network(format!("Failed to fetch URL: {}", e)))?;

    let final_url = resp.url().clone();
    let upstream_headers = resp.headers().clone();

    let mut body_bytes = resp
        .bytes()
        .await
        .map_err(|e| CommandError::Internal(format!("Failed to read response body: {}", e)))?;

    // If the response is HTML, it might be a player page. Try to extract the real m3u8.
    let content_type_str = upstream_headers
        .get("content-type")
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

            if let Some(ref referer) = referer {
                req = req.header("Referer", referer.as_str());
            } else if let Ok(parsed) = url::Url::parse(&m3u8_abs_url) {
                if let Some(host) = parsed.host_str() {
                    let origin = format!("{}://{}", parsed.scheme(), host);
                    req = req.header("Referer", format!("{}/", origin));
                }
            }

            if let Ok(resp) = req.send().await {
                if resp.status().is_success() {
                    if let Ok(bytes) = resp.bytes().await {
                        body_bytes = bytes;
                    }
                }
            }
        }
    }

    // Double-check: sniff the content to see if it's actually m3u8
    let content_is_m3u8 = is_m3u8 || {
        let sniff = std::str::from_utf8(&body_bytes[..body_bytes.len().min(20)])
            .unwrap_or("")
            .trim_start();
        sniff.starts_with("#EXTM3U") || sniff.starts_with("#EXT")
    };

    if content_is_m3u8 {
        // It's an m3u8 playlist -- rewrite segment URLs
        let text = String::from_utf8_lossy(&body_bytes);
        let base_url = final_url;

        let playlist_referer = if let Some(ref referer) = referer {
            Some(referer.clone())
        } else {
            base_url
                .host_str()
                .map(|host| format!("{}://{}/", base_url.scheme(), host))
        };

        let rewritten = rewrite_m3u8_urls(&text, &base_url, playlist_referer.as_deref());

        Ok(ProxyResult::Text {
            content: rewritten,
            content_type: "application/vnd.apple.mpegurl; charset=utf-8".to_string(),
        })
    } else {
        // Not m3u8 -- return binary data (TS segments, MP4, etc.)
        let content_type = if let Some(ct) = upstream_headers.get("content-type") {
            ct.to_str().unwrap_or("application/octet-stream").to_string()
        } else if check_url.ends_with(".ts") || check_url.contains(".ts?") {
            "video/mp2t".to_string()
        } else {
            "application/octet-stream".to_string()
        };

        Ok(ProxyResult::Binary {
            data: body_bytes.to_vec(),
            content_type,
        })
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
        // If it is already rewritten (e.g. starts with proxy command), don't rewrite it again.
        if trimmed.starts_with("tauri://") || trimmed.contains("__TAURI_PROXY__") {
            rewritten.push_str(line);
            rewritten.push('\n');
            continue;
        }

        let abs_url = resolve_url(base_url, trimmed);
        let mut proxy_url = format!("__TAURI_PROXY__{}", urlencoding::encode(&abs_url));
        if let Some(ref_val) = referer {
            proxy_url.push_str(&format!("&referer={}", urlencoding::encode(ref_val)));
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
    if uri.starts_with("tauri://") || uri.contains("__TAURI_PROXY__") {
        return None;
    }

    let abs_url = resolve_url(base_url, uri);
    let mut proxy_url = format!("__TAURI_PROXY__{}", urlencoding::encode(&abs_url));
    if let Some(ref_val) = referer {
        proxy_url.push_str(&format!("&referer={}", urlencoding::encode(ref_val)));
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

#[cfg(test)]
mod tests {
    use super::*;
    use url::Url;

    #[test]
    fn test_resolve_url() {
        let base = Url::parse("https://example.com/path/index.m3u8").unwrap();
        assert_eq!(
            resolve_url(&base, "segment.ts"),
            "https://example.com/path/segment.ts"
        );
        assert_eq!(
            resolve_url(&base, "/absolute.ts"),
            "https://example.com/absolute.ts"
        );
        assert_eq!(
            resolve_url(&base, "https://other.com/segment.ts"),
            "https://other.com/segment.ts"
        );
        assert_eq!(
            resolve_url(&base, "//proto.com/segment.ts"),
            "https://proto.com/segment.ts"
        );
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
        assert!(rewritten.contains(
            "URI=\"__TAURI_PROXY__https%3A%2F%2Fexample.com%2Fpath%2Fkey.key&referer=https%3A%2F%2Freferer.com\""
        ));
        assert!(rewritten.contains(
            "URI=\"__TAURI_PROXY__https%3A%2F%2Fexample.com%2Fpath%2Finit.mp4&referer=https%3A%2F%2Freferer.com\""
        ));

        // Assert segments are rewritten with referer
        assert!(rewritten.contains(
            "__TAURI_PROXY__https%3A%2F%2Fexample.com%2Fpath%2Fsegment_0.ts&referer=https%3A%2F%2Freferer.com"
        ));
        assert!(rewritten.contains(
            "__TAURI_PROXY__https%3A%2F%2Fexample.com%2Fpath%2Fsegment_1.ts%3Ftoken%3D123&referer=https%3A%2F%2Freferer.com"
        ));
        assert!(rewritten.contains(
            "__TAURI_PROXY__https%3A%2F%2Fother.com%2Fsegment_2.ts&referer=https%3A%2F%2Freferer.com"
        ));
    }
}
