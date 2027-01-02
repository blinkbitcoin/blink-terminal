/**
 * LNURL-pay Callback Endpoint
 *
 * Creates invoices for LNURL-pay requests.
 * Called by wallets when paying to username@terminal.blinkbtc.com
 *
 * GET /api/lnurlp/[username]/callback?amount=<millisats>&comment=<optional>
 * Returns a Lightning invoice according to LUD-06, committing to the pay
 * request's metadata by description hash, and a LUD-21 verify URL.
 *
 * Not rate limited per IP: custodial wallets call from a few server IPs, and
 * core applies its own limits (blink-wip#3126).
 */

import type { NextApiRequest, NextApiResponse } from "next"

import { handleLnurlpCallback } from "../../../../lib/lnurlp-routes"

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  return handleLnurlpCallback(req, res, { includeIdentifier: true })
}
