/**
 * LNURL-pay Verify Endpoint (LUD-21)
 *
 * Tells a wallet whether an invoice from our callback has been paid.
 *
 * GET /api/lnurlp/[username]/verify/[paymentHash]
 * Returns { status, settled, preimage, pr } as pay.blink.sv does.
 *
 * Not rate limited per IP: custodial wallets call from a few server IPs, and
 * core applies its own limits (blink-wip#3126).
 */

import type { NextApiRequest, NextApiResponse } from "next"

import BlinkAPI from "../../../../../lib/blink-api"

const PAYMENT_HASH_RE = /^[0-9a-f]{64}$/i

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ status: "ERROR", reason: "Method not allowed" })
  }

  const { paymentHash } = req.query as { paymentHash: string }

  if (typeof paymentHash !== "string" || !PAYMENT_HASH_RE.test(paymentHash)) {
    return res.status(400).json({ status: "ERROR", reason: "Invalid payment hash" })
  }

  try {
    const paymentStatus = await BlinkAPI.getInvoicePaymentStatusByHash(paymentHash)

    if (paymentStatus?.status === "PAID" && paymentStatus.paymentPreimage) {
      return res.status(200).json({
        status: "OK",
        settled: true,
        preimage: paymentStatus.paymentPreimage,
        pr: paymentStatus.paymentRequest,
      })
    }

    if (paymentStatus?.status === "PENDING") {
      return res.status(200).json({
        status: "OK",
        settled: false,
        preimage: null,
        pr: paymentStatus.paymentRequest,
      })
    }

    if (paymentStatus?.status === "EXPIRED") {
      return res.status(200).json({ status: "ERROR", reason: "Invoice expired." })
    }

    return res.status(200).json({
      status: "ERROR",
      reason: "Invoice not paid or preimage not available.",
    })
  } catch (error: unknown) {
    console.error("[LNURL Verify] Error:", error)
    return res.status(500).json({
      status: "ERROR",
      reason: "We could not verify the invoice. Please try again later.",
    })
  }
}
