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

import { handleLnurlpPayRequest } from "../../../../lib/lnurlp-routes"

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  return handleLnurlpPayRequest(req, res, {
    callbackPath: (username) => `/api/lnurlp/${username}/callback`,
    includeIdentifier: true,
  })
}
