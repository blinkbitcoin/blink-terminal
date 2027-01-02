/**
 * Shared server helpers for the terminal's LNURL-pay (LUD-06/16) routes.
 *
 * These mirror pay.blink.sv (blink monorepo `apps/pay/app/lnurlp`) so wallets
 * see the same pay request and invoice from either host (blink-wip#3126).
 */

import { Buffer } from "buffer"

import BlinkAPI from "./blink-api"

// LUD-12: commentAllowed is a character count, not a byte count
export const LNURL_COMMENT_MAX_CHARACTERS = 280

// BOLT11 d-tag max payload size in bytes (UTF-8)
export const BOLT11_MAX_MEMO_BYTES = 639

/**
 * The metadata string of the pay request. The callback hashes this exact
 * string into the invoice's description hash, so both must build it here.
 *
 * Without the identifier, Blink wallets can't read the pay request as a Blink
 * user's address and turn it into an intraledger payment, which drops a fixed
 * amount (the paycode routes, blink-wip#3127).
 */
export function buildLnurlpMetadata(
  username: string,
  host: string,
  { includeIdentifier = true }: { includeIdentifier?: boolean } = {},
): string {
  const metadata = [["text/plain", `Payment to ${username}`]]
  if (includeIdentifier) metadata.push(["text/identifier", `${username}@${host}`])
  return JSON.stringify(metadata)
}

const isDisallowedCharacter = (codePoint: number): boolean => {
  if (codePoint <= 0x1f) {
    return codePoint !== 0x09 && codePoint !== 0x0a && codePoint !== 0x0d
  }

  if (codePoint === 0x7f) return true
  if (codePoint >= 0x80 && codePoint <= 0x9f) return true

  if (codePoint >= 0x200b && codePoint <= 0x200f) return true
  if (codePoint >= 0x202a && codePoint <= 0x202e) return true
  if (codePoint >= 0x2060 && codePoint <= 0x2065) return true
  if (codePoint >= 0x2066 && codePoint <= 0x2069) return true
  if (codePoint === 0xfeff) return true

  return false
}

/** Trims a payer comment and drops control and invisible formatting characters. */
export function sanitizeComment(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null

  const trimmed = value.trim()
  if (!trimmed) return null

  const chars: string[] = []
  for (const char of trimmed) {
    const codePoint = char.codePointAt(0)
    if (codePoint !== undefined && !isDisallowedCharacter(codePoint)) {
      chars.push(char)
    }
  }

  const result = chars.join("").trim()
  return result || null
}

export const isCommentWithinLnurlLimit = (comment: string): boolean =>
  Array.from(comment).length <= LNURL_COMMENT_MAX_CHARACTERS

export const isCommentWithinBolt11MemoLimit = (comment: string): boolean =>
  Buffer.byteLength(comment, "utf8") <= BOLT11_MAX_MEMO_BYTES

/**
 * The fixed amount, in millisatoshis, asked for by `?amount=&currency=`.
 *
 * `amount` is in the currency's minor unit (sats for BTC or no currency, cents
 * for USD), as the mobile app's Paycode encodes it. Fiat is converted with
 * Blink's realtime price. Returns null when no usable amount is given, so the
 * pay request stays variable. Throws when the price can't be fetched, so a
 * fiat Paycode never silently becomes a variable amount.
 */
export async function resolveFixedAmountMsats(
  amount: unknown,
  currency: unknown,
): Promise<number | null> {
  if (typeof amount !== "string" || !amount) return null
  const value = Number(amount)
  if (!Number.isFinite(value) || value <= 0) return null

  let sats: number
  if (typeof currency === "string" && currency && currency.toUpperCase() !== "BTC") {
    const { satPriceInCurrency } = await BlinkAPI.getExchangeRatePublic(currency)
    sats = Math.round(value / satPriceInCurrency)
  } else {
    if (!Number.isInteger(value)) return null
    sats = value
  }

  return sats > 0 ? sats * 1000 : null
}
