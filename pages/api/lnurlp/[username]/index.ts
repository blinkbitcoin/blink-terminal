/**
 * LNURL-pay Metadata Endpoint
 *
 * Provides LNURL-pay metadata for any Blink username.
 * Enables Lightning Address support: username@terminal.blinkbtc.com
 *
 * GET /api/lnurlp/[username]?amount=<minor units>&currency=<code> (both optional)
 * Returns LNURL-pay metadata according to LUD-06. With an amount, min = max
 * so the payer's wallet sends exactly that amount (as on pay.blink.sv).
 *
 * Not rate limited per IP: custodial wallets call from a few server IPs, and
 * core applies its own limits (blink-wip#3126).
 */

import type { NextApiRequest, NextApiResponse } from "next"

import BlinkAPI from "../../../../lib/blink-api"
import {
  buildLnurlpMetadata,
  LNURL_COMMENT_MAX_CHARACTERS,
  resolveFixedAmountMsats,
} from "../../../../lib/lnurlp"
import { isValidBlinkUsername } from "../../../../lib/paycode-lnurl"

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ status: "ERROR", reason: "Method not allowed" })
  }

  const { username, amount, currency } = req.query as {
    username: string
    amount?: string | string[]
    currency?: string | string[]
  }

  if (!username) {
    return res.status(400).json({ status: "ERROR", reason: "Username is required" })
  }

  if (!isValidBlinkUsername(username)) {
    return res.status(400).json({ status: "ERROR", reason: "Invalid username format" })
  }

  try {
    // Verify user exists by querying Blink API
    let walletInfo: { id: string } | undefined
    try {
      walletInfo = await BlinkAPI.getWalletByUsername(username)
    } catch (_err) {
      console.log(`[LNURL] User not found: ${username}`)
      return res.status(404).json({
        status: "ERROR",
        reason: `Couldn't find user '${username}'.`,
      })
    }

    if (!walletInfo?.id) {
      return res.status(404).json({
        status: "ERROR",
        reason: `Couldn't find user '${username}'.`,
      })
    }

    // Build callback URL
    const protocol = req.headers["x-forwarded-proto"] || "https"
    const host = req.headers["x-forwarded-host"] || req.headers.host
    const callback = `${protocol}://${host}/api/lnurlp/${username}/callback`

    const metadata = buildLnurlpMetadata(username, String(host))

    const fixedAmountMsats = await resolveFixedAmountMsats(amount, currency)

    // LNURL-pay response (LUD-06)
    return res.status(200).json({
      callback,
      minSendable: fixedAmountMsats ?? 1000, // 1 sat in millisats
      maxSendable: fixedAmountMsats ?? 100000000000, // 1 BTC in millisats
      metadata,
      commentAllowed: LNURL_COMMENT_MAX_CHARACTERS,
      tag: "payRequest",
    })
  } catch (error: unknown) {
    console.error("[LNURL] Error:", error)
    return res.status(500).json({
      status: "ERROR",
      reason: "Internal server error",
    })
  }
}
