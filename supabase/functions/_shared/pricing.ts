// Server-side price list shared by checkout and payment confirmation.
// The caller never decides a price, and a currency is offered only when the
// server can price it: USD, the fixed naira consultation fee, or a currency
// with a real exchange rate on file.
export const BASE_FEE_USD = 7
export const CONSULTATION_NGN = 3500
export const YEARLY_FACTOR = 10 // yearly = 10x monthly (2 months free)

export type PaymentType = 'subscription' | 'consultation'

/** True when the currency needs an exchange rate to be priced. */
export function needsRate(type: PaymentType, currency: string): boolean {
  if (currency === 'USD') return false
  if (type === 'consultation' && currency === 'NGN') return false
  return true
}

/**
 * The exact amount to charge, or null when the currency is not offered.
 * `rate` is units of USD per one unit of `currency`, as stored in exchange_rates.
 */
export function listedPrice(
  type: PaymentType,
  plan: string | undefined,
  currency: string,
  rate: number | null | undefined,
): number | null {
  if (!/^[A-Z]{3}$/.test(currency)) return null
  if (type === 'consultation' && currency === 'NGN') return CONSULTATION_NGN
  const baseUSD = type === 'consultation'
    ? BASE_FEE_USD
    : (plan === 'yearly' ? BASE_FEE_USD * YEARLY_FACTOR : BASE_FEE_USD)
  if (currency === 'USD') return baseUSD
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) return null
  return Math.round(baseUSD / rate)
}

/**
 * The period a subscription payment buys, counted from the day it was paid,
 * so confirming the same payment again can never add time.
 */
export function subscriptionPeriod(plan: string | undefined, paidAt: Date): { startsAt: Date; expiresAt: Date } {
  const startsAt = new Date(paidAt)
  const expiresAt = new Date(paidAt)
  if (plan === 'yearly') expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + 1)
  else expiresAt.setUTCMonth(expiresAt.getUTCMonth() + 1)
  return { startsAt, expiresAt }
}
