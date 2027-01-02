/**
 * The terminal's LNURL-pay (LUD-06) pay request and callback handlers.
 *
 * Shared by the Lightning-address routes (/api/lnurlp/[username] and
 * /.well-known/lnurlp/[username]) and the paycode routes
 * (/api/paycode/lnurlp/[username]), so paycodes resolve against this
 * environment's Blink API instead of calling pay.blink.sv (blink-wip#3127).
 */

import crypto from "crypto"

import type { NextApiRequest, NextApiResponse } from "next"

import BlinkAPI from "./blink-api"
import {
  BOLT11_MAX_MEMO_BYTES,
  buildLnurlpMetadata,
  isCommentWithinBolt11MemoLimit,
  isCommentWithinLnurlLimit,
  LNURL_COMMENT_MAX_CHARACTERS,
  resolveFixedAmountMsats,
  sanitizeComment,
} from "./lnurlp"
import { isValidBlinkUsername } from "./paycode-lnurl"

export interface LnurlpRouteOptions {
  /** Path of the callback that pairs with this pay request. */
  callbackPath: (username: string) => string
  /** Whether the metadata names `username@host` (see buildLnurlpMetadata). */
  includeIdentifier: boolean
}

export async function handleLnurlpPayRequest(
  req: NextApiRequest,
  res: NextApiResponse,
  { callbackPath, includeIdentifier }: LnurlpRouteOptions,
) {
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
    const callback = `${protocol}://${host}${callbackPath(username)}`

    const metadata = buildLnurlpMetadata(username, String(host), { includeIdentifier })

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

export async function handleLnurlpCallback(
  req: NextApiRequest,
  res: NextApiResponse,
  { includeIdentifier }: Pick<LnurlpRouteOptions, "includeIdentifier">,
) {
  if (req.method !== "GET") {
    return res.status(405).json({ status: "ERROR", reason: "Method not allowed" })
  }

  const {
    username,
    amount,
    comment: rawComment,
  } = req.query as {
    username: string
    amount: string
    comment?: string | string[]
  }

  if (!username) {
    return res.status(400).json({ status: "ERROR", reason: "Username is required" })
  }

  if (!isValidBlinkUsername(username)) {
    return res.status(400).json({ status: "ERROR", reason: "Invalid username format" })
  }

  if (!amount) {
    return res.status(400).json({ status: "ERROR", reason: "Amount is required" })
  }

  if (Array.isArray(rawComment)) {
    return res.status(400).json({ status: "ERROR", reason: "Invalid comment" })
  }

  if (rawComment && !isCommentWithinLnurlLimit(rawComment)) {
    return res.status(400).json({
      status: "ERROR",
      reason: `Comment too long. Maximum ${LNURL_COMMENT_MAX_CHARACTERS} characters allowed.`,
    })
  }

  const comment = sanitizeComment(rawComment)

  if (comment && !isCommentWithinBolt11MemoLimit(comment)) {
    return res.status(400).json({
      status: "ERROR",
      reason: `Comment exceeds BOLT11 memo limit (${BOLT11_MAX_MEMO_BYTES} UTF-8 bytes).`,
    })
  }

  // Parse amount (in millisats)
  const amountMsats = parseInt(amount, 10)
  if (isNaN(amountMsats) || amountMsats < 1000) {
    return res.status(400).json({ status: "ERROR", reason: "Invalid amount" })
  }

  // Convert to sats (must be whole sats)
  const amountSats = Math.round(amountMsats / 1000)
  if ((amountSats * 1000).toString() !== amount) {
    return res.status(400).json({
      status: "ERROR",
      reason: "Millisatoshi amounts are not supported, please send a value in full sats.",
    })
  }

  // Enforce limits
  if (amountSats < 1) {
    return res.status(400).json({ status: "ERROR", reason: "Minimum amount is 1 sat" })
  }
  if (amountSats > 100000000) {
    // 1 BTC
    return res.status(400).json({ status: "ERROR", reason: "Maximum amount is 1 BTC" })
  }

  try {
    // Get user's BTC wallet (LNURL always uses BTC)
    let walletInfo: { id: string } | undefined
    try {
      walletInfo = await BlinkAPI.getBtcWalletByUsername(username)
    } catch (_err) {
      console.log(`[LNURL Callback] User not found: ${username}`)
      return res.status(404).json({
        status: "ERROR",
        reason: `Couldn't find user '${username}'.`,
      })
    }

    if (!walletInfo?.id) {
      return res.status(404).json({
        status: "ERROR",
        reason: `Couldn't find wallet for user '${username}'.`,
      })
    }

    // Build metadata for description hash (LUD-06 requirement)
    const host = req.headers["x-forwarded-host"] || req.headers.host
    const metadata = buildLnurlpMetadata(username, String(host), { includeIdentifier })
    const descriptionHash = crypto.createHash("sha256").update(metadata).digest("hex")

    let invoice: { paymentRequest: string; paymentHash?: string } | undefined
    try {
      invoice = await BlinkAPI.createInvoiceOnBehalfOfRecipient(
        walletInfo.id,
        amountSats,
        comment ?? "", // the payer's comment only (no memo without one), as on pay
        15, // 15 minutes expiry
        null,
        descriptionHash,
      )
    } catch (invoiceError: unknown) {
      const invoiceMessage =
        invoiceError instanceof Error ? invoiceError.message : "Unknown error"
      console.error("[LNURL Callback] Invoice creation failed:", invoiceMessage)
      return res.status(500).json({
        status: "ERROR",
        reason: "Failed to create invoice",
      })
    }

    if (!invoice?.paymentRequest) {
      return res.status(500).json({
        status: "ERROR",
        reason: "Invoice creation returned empty result",
      })
    }

    console.log(`[LNURL Callback] Invoice created for ${username}:`, {
      sats: amountSats,
      paymentHash: invoice.paymentHash?.substring(0, 16) + "...",
    })

    // LUD-21 verify URL, answered in JSON by /api/lnurlp/[username]/verify
    const protocol = req.headers["x-forwarded-proto"] || "https"
    const verifyUrl = `${protocol}://${host}/api/lnurlp/${username}/verify/${invoice.paymentHash}`

    // Return LNURL-pay callback response (LUD-06)
    return res.status(200).json({
      pr: invoice.paymentRequest,
      routes: [],
      verify: verifyUrl,
    })
  } catch (error: unknown) {
    console.error("[LNURL Callback] Error:", error)
    return res.status(500).json({
      status: "ERROR",
      reason: "Internal server error",
    })
  }
}
