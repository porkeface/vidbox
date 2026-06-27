use std::net::IpAddr;

use crate::error::AppError;

/// Validate that a URL points to an external (non-private) host. Rejects SSRF attempts.
pub fn validate_external_url(url_str: &str) -> Result<url::Url, AppError> {
    let parsed =
        url::Url::parse(url_str).map_err(|_| AppError::BadRequest("Invalid URL".to_string()))?;

    let scheme = parsed.scheme();
    if scheme != "http" && scheme != "https" {
        return Err(AppError::BadRequest(
            "Only HTTP/HTTPS URLs are allowed".to_string(),
        ));
    }

    let host_str = match parsed.host_str() {
        Some(h) => h,
        None => return Err(AppError::BadRequest("URL has no host".to_string())),
    };

    // Block localhost by name
    let blocked_hosts = ["localhost", "127.0.0.1", "::1", "0.0.0.0", "[::1]"];
    if blocked_hosts.contains(&host_str) {
        return Err(AppError::BadRequest(
            "Internal URLs not allowed".to_string(),
        ));
    }

    // Block private/reserved IP ranges
    if let Ok(ip) = host_str.parse::<IpAddr>() {
        match ip {
            IpAddr::V4(v4) => {
                if v4.is_loopback()
                    || v4.is_private()
                    || v4.is_link_local()
                    || v4.is_broadcast()
                    || v4.is_unspecified()
                    || (v4.octets()[0] == 169 && v4.octets()[1] == 254)
                {
                    return Err(AppError::BadRequest(
                        "Private/internal IP addresses not allowed".to_string(),
                    ));
                }
            }
            IpAddr::V6(v6) => {
                if v6.is_loopback() || v6.is_unspecified() {
                    return Err(AppError::BadRequest(
                        "Private/internal IP addresses not allowed".to_string(),
                    ));
                }
                // Block IPv4-mapped IPv6 addresses (e.g. ::ffff:10.0.0.1)
                if let Some(v4) = v6.to_ipv4_mapped() {
                    if v4.is_loopback()
                        || v4.is_private()
                        || v4.is_link_local()
                        || v4.is_broadcast()
                        || v4.is_unspecified()
                        || (v4.octets()[0] == 169 && v4.octets()[1] == 254)
                    {
                        return Err(AppError::BadRequest(
                            "Private/internal IP addresses not allowed".to_string(),
                        ));
                    }
                }
            }
        }
    }

    Ok(parsed)
}
