pub mod alist;
pub mod emby;
pub mod maccms;
pub mod traits;

pub use traits::*;

use reqwest::Client;
use std::time::Duration;

/// Create a shared HTTP client with proper proxy configuration.
/// Reads HTTP_PROXY/HTTPS_PROXY/ALL_PROXY from environment.
pub fn build_http_client(user_agent: &str, timeout_secs: u64) -> Client {
    let mut builder = Client::builder()
        .user_agent(user_agent)
        .timeout(Duration::from_secs(timeout_secs));

    // reqwest reads HTTP_PROXY/HTTPS_PROXY/ALL_PROXY by default,
    // but we also check VIDBOX_HTTP_PROXY for explicit override.
    if let Ok(proxy_url) = std::env::var("VIDBOX_HTTP_PROXY") {
        if let Ok(proxy) = reqwest::Proxy::all(&proxy_url) {
            builder = builder.proxy(proxy);
        }
    }

    builder.build().expect("Failed to build HTTP client")
}
