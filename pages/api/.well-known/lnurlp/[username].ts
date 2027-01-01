/**
 * Lightning Address Endpoint
 *
 * This endpoint handles Lightning Address requests for username@terminal.blinkbtc.com
 * According to LUD-16, wallets query: GET /.well-known/lnurlp/<username>
 *
 * Serves the same pay request as our main LNURL-pay endpoint at /api/lnurlp/[username]
 */

export { default } from "../../lnurlp/[username]"
