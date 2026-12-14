/**
 * Dormant, provider-agnostic payment & licensing contract for TypingZone Desktop.
 *
 * IMPORTANT:
 * - `PAYMENT_ENFORCEMENT_ENABLED` is `false` — no paywalls or lockouts are active.
 * - All features remain 100% unlocked offline until you choose and wire a provider
 *   (Stripe, Lemon Squeezy, Paddle, Gumroad, or Supabase Edge Functions).
 */

export const PAYMENT_ENFORCEMENT_ENABLED = false as const

export type BillingProviderId = 'none' | 'stripe' | 'lemon_squeezy' | 'paddle' | 'gumroad'
export type LicensePlan = 'free' | 'pro_monthly' | 'pro_yearly' | 'pro_lifetime'
export type LicenseStatus = 'unenforced' | 'active' | 'expired' | 'revoked'

export interface BillingStatusSnapshot {
  enforcement_enabled: boolean
  provider: BillingProviderId
  plan: LicensePlan
  status: LicenseStatus
  pro_unlocked: boolean
  offline_ready: boolean
}

export interface CheckoutIntent {
  plan: Exclude<LicensePlan, 'free'>
  email?: string
  sourceFeature?: string
}

export interface BillingProviderAdapter {
  readonly id: Exclude<BillingProviderId, 'none'>
  getStatus: () => Promise<BillingStatusSnapshot>
  createCheckoutUrl?: (intent: CheckoutIntent) => Promise<string | null>
  activateLicenseKey?: (licenseKey: string) => Promise<BillingStatusSnapshot>
  restorePurchases?: () => Promise<BillingStatusSnapshot>
}

const DORMANT_STATUS: BillingStatusSnapshot = {
  enforcement_enabled: PAYMENT_ENFORCEMENT_ENABLED,
  provider: 'none',
  plan: 'pro_lifetime',
  status: 'unenforced',
  pro_unlocked: true,
  offline_ready: true
}

const ALLOWED_CHECKOUT_HOSTS = [
  'checkout.stripe.com',
  'billing.stripe.com',
  'lemonsqueezy.com',
  'paddle.com',
  'gumroad.com',
  'typingzone.app'
] as const

let activeProvider: BillingProviderAdapter | null = null

/** Registers a future billing provider without changing any UI call sites. */
export function registerBillingProvider(provider: BillingProviderAdapter | null): void {
  activeProvider = provider
}

/** Validates a future license key format (ASCII alphanumerics & dashes, 8–128 chars). */
export function sanitizeLicenseKey(raw: string): string | null {
  const trimmed = raw.trim()
  if (trimmed.length < 8 || trimmed.length > 128) return null
  if (!/^[A-Za-z0-9-]+$/.test(trimmed)) return null
  if (!/[A-Za-z0-9]/.test(trimmed)) return null
  return trimmed.toUpperCase()
}

/** Strict HTTPS allowlist validator for future external checkout URLs. */
export function isSafeCheckoutUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim())
    if (parsed.protocol !== 'https:') return false
    if (parsed.username || parsed.password) return false
    const host = parsed.hostname.toLowerCase()
    return ALLOWED_CHECKOUT_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    )
  } catch {
    return false
  }
}

/**
 * Returns the current billing/license snapshot.
 * While `PAYMENT_ENFORCEMENT_ENABLED` is `false`, always returns full unlocked status.
 */
export async function getBillingStatus(): Promise<BillingStatusSnapshot> {
  if (!PAYMENT_ENFORCEMENT_ENABLED || !activeProvider) {
    return { ...DORMANT_STATUS }
  }
  return activeProvider.getStatus()
}

/**
 * Feature access check hook for future plans.
 * Always returns `true` while payment enforcement is disabled.
 */
export function hasFeatureAccess(snapshot?: BillingStatusSnapshot | null): boolean {
  if (!PAYMENT_ENFORCEMENT_ENABLED) return true
  return Boolean(snapshot?.pro_unlocked)
}
