/**
 * Paycode LNURL-pay callback endpoint
 *
 * GET /api/paycode/lnurlp/callback/[username]?amount=X (in millisatoshis)
 *
 * Following LUD-06 spec: https://github.com/lnurl/luds/blob/luds/06.md
 *
 * Creates the invoice with the terminal's own LNURL-pay callback, committing
 * to the identifier-less metadata of /api/paycode/lnurlp/[username]
 * (blink-wip#3127).
 *
 * RESERVED FOR FUTURE USE: paired with /api/paycode/lnurlp/[username]. Retained
 * for possible reintroduction of fixed-amount paycodes after the Paycodes menu
 * and print page were unified into the variable-amount-only PrintPaycodeView.
 */

import type { NextApiRequest, NextApiResponse } from "next"

import { handleLnurlpCallback } from "../../../../../lib/lnurlp-routes"
import { withRateLimit, RATE_LIMIT_PUBLIC } from "../../../../../lib/rate-limit"

async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Add CORS headers for LNURL compatibility
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type")

  if (req.method === "OPTIONS") {
    return res.status(200).end()
  }

  return handleLnurlpCallback(req, res, { includeIdentifier: false })
}

export default withRateLimit(
  handler,
  RATE_LIMIT_PUBLIC,
  "paycode/lnurlp/callback/[username]",
)
