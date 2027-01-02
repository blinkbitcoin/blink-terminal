/**
 * Paycode LNURL-pay endpoint that supports fixed amounts
 *
 * GET /api/paycode/lnurlp/[username]?amount=1000&currency=USD (both optional;
 * amount in the currency's minor unit, sats when no currency is given)
 *
 * Following LUD-06 spec: https://github.com/lnurl/luds/blob/luds/06.md
 *
 * Served by the terminal's own LNURL-pay handler against this environment's
 * Blink API (blink-wip#3127). The metadata leaves out `text/identifier`, so
 * Blink wallets don't turn the payment into an intraledger one and lose a
 * fixed amount (blink-mobile#3583); ./callback/[username] hashes the same metadata.
 *
 * RESERVED FOR FUTURE USE: fixed-amount paycodes were removed from the UI when
 * the Paycodes menu and the `/[username]/print` page were unified into the
 * shared, variable-amount-only PrintPaycodeView. This route (and its callback
 * sibling) is intentionally retained so fixed amounts can be reintroduced
 * without re-implementing the server side, and because printed fixed-amount
 * paycodes may already encode it.
 */

import type { NextApiRequest, NextApiResponse } from "next"

import { handleLnurlpPayRequest } from "../../../../lib/lnurlp-routes"
import { withRateLimit, RATE_LIMIT_PUBLIC } from "../../../../lib/rate-limit"

async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Add CORS headers for LNURL compatibility
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type")

  if (req.method === "OPTIONS") {
    return res.status(200).end()
  }

  return handleLnurlpPayRequest(req, res, {
    callbackPath: (username) =>
      `/api/paycode/lnurlp/callback/${encodeURIComponent(username)}`,
    includeIdentifier: false,
  })
}

export default withRateLimit(handler, RATE_LIMIT_PUBLIC, "paycode/lnurlp/[username]")
