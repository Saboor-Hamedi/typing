//! Dormant, provider-agnostic payment & license foundation for TypingZone Desktop.
//!
//! IMPORTANT:
//! - Payment enforcement is intentionally DISABLED (`PAYMENT_ENFORCEMENT_ENABLED = false`).
//! - All features remain 100% unlocked offline until a real payment provider is wired
//!   and enforcement is explicitly enabled.
//! - When you are ready to integrate Stripe, Lemon Squeezy, Paddle, or Gumroad,
//!   plug the provider verification into this module without touching UI or game logic.

use serde::{Deserialize, Serialize};
use url::Url;

/// Master switch for payment/license gating.
/// Kept `false` so desktop remains completely open until a payment system is configured.
pub const PAYMENT_ENFORCEMENT_ENABLED: bool = false;

pub const MAX_LICENSE_KEY_LEN: usize = 128;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum BillingProviderKind {
    None,
    Stripe,
    LemonSqueezy,
    Paddle,
    Gumroad,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum LicensePlan {
    Free,
    ProMonthly,
    ProYearly,
    ProLifetime,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum LicenseStatus {
    Unenforced,
    Active,
    Expired,
    Revoked,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct BillingStatusSnapshot {
    pub enforcement_enabled: bool,
    pub provider: BillingProviderKind,
    pub plan: LicensePlan,
    pub status: LicenseStatus,
    pub pro_unlocked: bool,
    pub offline_ready: bool,
}

/// Returns the current desktop billing snapshot.
/// While `PAYMENT_ENFORCEMENT_ENABLED` is `false`, all features are unlocked offline.
pub fn current_billing_status() -> BillingStatusSnapshot {
    BillingStatusSnapshot {
        enforcement_enabled: PAYMENT_ENFORCEMENT_ENABLED,
        provider: BillingProviderKind::None,
        plan: LicensePlan::ProLifetime,
        status: LicenseStatus::Unenforced,
        pro_unlocked: !PAYMENT_ENFORCEMENT_ENABLED,
        offline_ready: true,
    }
}

/// Sanitizes a future license key input (ASCII alphanumerics and dashes only,
/// trimmed and uppercased) before validation or storage.
#[allow(dead_code)]
pub fn sanitize_license_key(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.len() < 8 || trimmed.len() > MAX_LICENSE_KEY_LEN {
        return None;
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return None;
    }
    if !trimmed.chars().any(|c| c.is_ascii_alphanumeric()) {
        return None;
    }
    Some(trimmed.to_ascii_uppercase())
}

/// Strict HTTPS checkout URL allowlist for future payment provider redirects.
/// Rejects `http:`, `javascript:`, embedded credentials, and unknown hosts.
#[allow(dead_code)]
pub fn is_allowed_checkout_url(raw: &str) -> bool {
    let Ok(parsed) = Url::parse(raw.trim()) else {
        return false;
    };
    if parsed.scheme() != "https" {
        return false;
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return false;
    }
    let Some(host) = parsed.host_str() else {
        return false;
    };
    let host = host.to_ascii_lowercase();
    host == "checkout.stripe.com"
        || host == "billing.stripe.com"
        || host == "lemonsqueezy.com"
        || host.ends_with(".lemonsqueezy.com")
        || host == "paddle.com"
        || host.ends_with(".paddle.com")
        || host == "gumroad.com"
        || host.ends_with(".gumroad.com")
        || host == "typingzone.app"
        || host.ends_with(".typingzone.app")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn billing_is_dormant_and_unenforced_by_default() {
        let status = current_billing_status();
        assert!(!PAYMENT_ENFORCEMENT_ENABLED);
        assert!(!status.enforcement_enabled);
        assert_eq!(status.provider, BillingProviderKind::None);
        assert_eq!(status.status, LicenseStatus::Unenforced);
        assert!(status.pro_unlocked);
        assert!(status.offline_ready);
    }

    #[test]
    fn license_key_sanitizer_accepts_clean_keys_and_rejects_junk() {
        assert_eq!(
            sanitize_license_key("  tz-abcd-1234-efgh  "),
            Some("TZ-ABCD-1234-EFGH".to_string())
        );
        assert_eq!(sanitize_license_key("short"), None);
        assert_eq!(sanitize_license_key("TZ-1234; DROP TABLE"), None);
        assert_eq!(sanitize_license_key("--------"), None);
    }

    #[test]
    fn checkout_url_allowlist_blocks_insecure_or_untrusted_urls() {
        assert!(is_allowed_checkout_url("https://checkout.stripe.com/c/pay/cs_test_123"));
        assert!(is_allowed_checkout_url("https://typingzone.lemonsqueezy.com/buy/abc"));
        assert!(is_allowed_checkout_url("https://pay.paddle.com/checkout/123"));
        assert!(!is_allowed_checkout_url("http://checkout.stripe.com/c/pay/cs_test_123"));
        assert!(!is_allowed_checkout_url("javascript:alert(1)"));
        assert!(!is_allowed_checkout_url("https://user:pass@checkout.stripe.com/pay"));
        assert!(!is_allowed_checkout_url("https://evil.example.com/checkout"));
    }
}
