/** @jest-environment node */

/**
 * Batch payments: LNURL rows are paid through core lnurlPaymentSend with the
 * row amount, and the batch summary is built from what was actually paid.
 */

import { bech32 } from "bech32"

jest.mock("../../lib/config/api", () => ({
  getApiUrl: () => "https://api.blink.sv/graphql",
}))

import {
  executeBatchPayments,
  executeLnurlPayment,
  processPayment,
  PAYMENT_ERROR_CODES,
  type FlatValidationResult,
} from "../../lib/batch-payments/payment-executor"

const API_URL = "https://api.blink.sv/graphql"
const LNURL = bech32.encode(
  "lnurl",
  bech32.toWords(Buffer.from("https://pay.example.com/lnurlp/alice", "utf8")),
  2000,
)

const mockFetch = jest.fn()

beforeEach(() => {
  mockFetch.mockReset()
  global.fetch = mockFetch as unknown as typeof fetch
})

const gqlResponse = (data: unknown) => ({
  ok: true,
  status: 200,
  json: async () => data,
})

const lnurlPayload = (payload: unknown) =>
  gqlResponse({ data: { lnurlPaymentSend: payload } })

const sentBodies = () =>
  mockFetch.mock.calls.map(([url, init]) => ({
    url,
    body: JSON.parse((init as RequestInit).body as string),
  }))

const pay = (amountSats: number) =>
  executeLnurlPayment({
    apiKey: "key",
    senderWalletId: "btc-wallet",
    lnurl: LNURL,
    amountSats,
  })

describe("executeLnurlPayment", () => {
  it("pays the exact row amount through lnurlPaymentSend and reports settlement", async () => {
    mockFetch.mockResolvedValueOnce(
      lnurlPayload({
        status: "SUCCESS",
        errors: [],
        transaction: {
          settlementAmount: -1003,
          settlementFee: 3,
          settlementCurrency: "BTC",
        },
      }),
    )

    const result = await pay(1000)

    expect(result).toMatchObject({
      success: true,
      status: "SUCCESS",
      sentSats: 1000,
      feeSats: 3,
    })
    const calls = sentBodies()
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe(API_URL)
    expect(calls[0].body.query).toContain("lnurlPaymentSend")
    expect(calls[0].body.query).not.toContain("lnInvoicePaymentSend")
    expect(calls[0].body.variables).toEqual({
      input: { walletId: "btc-wallet", lnurl: LNURL, amount: 1000 },
    })
    expect((mockFetch.mock.calls[0][1] as RequestInit).headers).toMatchObject({
      "X-API-KEY": "key",
    })
  })

  it.each([
    [
      "an invoice for more than the row",
      "Lnurl service returned an invoice with an invalid amount",
    ],
    ["an amountless invoice", "Lnurl service returned an invoice with an invalid amount"],
    ["an unreachable LNURL service", "LNURL service unreachable or not allowed"],
  ])(
    "fails the row when core refuses %s, and sends nothing else",
    async (_case, message) => {
      mockFetch.mockResolvedValueOnce(
        lnurlPayload({
          status: "FAILURE",
          errors: [{ message, code: "LNURL_REQUEST_INVOICE_ERROR" }],
          transaction: null,
        }),
      )

      const result = await pay(1000)

      expect(result.success).toBe(false)
      expect(result.sentSats).toBe(0)
      expect(result.error).toEqual({ code: PAYMENT_ERROR_CODES.PAYMENT_FAILED, message })
      expect(mockFetch).toHaveBeenCalledTimes(1)
      expect(mockFetch.mock.calls[0][0]).toBe(API_URL)
    },
  )

  it.each([null, undefined, 0, -5, 1.5, Number.NaN])(
    "refuses amountSats %p without calling anything",
    async (amount) => {
      const result = await pay(amount as unknown as number)
      expect(result.success).toBe(false)
      expect(result.sentSats).toBe(0)
      expect(result.error?.code).toBe(PAYMENT_ERROR_CODES.PAYMENT_FAILED)
      expect(mockFetch).not.toHaveBeenCalled()
    },
  )

  it("counts a pending payment as sent and keeps its status", async () => {
    mockFetch.mockResolvedValueOnce(
      lnurlPayload({
        status: "PENDING",
        errors: [],
        transaction: {
          settlementAmount: -1010,
          settlementFee: 10,
          settlementCurrency: "BTC",
        },
      }),
    )
    expect(await pay(1000)).toMatchObject({
      success: true,
      status: "PENDING",
      sentSats: 1000,
      feeSats: 10,
    })
  })

  it.each(["FAILURE", "ALREADY_PAID", undefined])(
    "fails the row on status %p",
    async (status) => {
      mockFetch.mockResolvedValueOnce(lnurlPayload({ status, errors: [] }))
      const result = await pay(1000)
      expect(result.success).toBe(false)
      expect(result.sentSats).toBe(0)
      expect(result.error?.code).toBe(PAYMENT_ERROR_CODES.PAYMENT_FAILED)
    },
  )

  it("falls back to the row amount when settlement is not in sats", async () => {
    mockFetch.mockResolvedValueOnce(
      lnurlPayload({
        status: "SUCCESS",
        errors: [],
        transaction: {
          settlementAmount: -95,
          settlementFee: 1,
          settlementCurrency: "USD",
        },
      }),
    )
    expect(await pay(1000)).toMatchObject({ success: true, sentSats: 1000, feeSats: 0 })
  })

  it("maps core payment error codes", async () => {
    mockFetch.mockResolvedValueOnce(
      lnurlPayload({
        status: "FAILURE",
        errors: [{ message: "no money", code: "INSUFFICIENT_BALANCE" }],
      }),
    )
    expect((await pay(1000)).error?.code).toBe(PAYMENT_ERROR_CODES.INSUFFICIENT_BALANCE)
  })

  it("reports a top-level GraphQL error as a failed row", async () => {
    mockFetch.mockResolvedValueOnce(
      gqlResponse({ errors: [{ message: "Not authorized" }] }),
    )
    expect(await pay(1000)).toMatchObject({
      success: false,
      sentSats: 0,
      error: { code: PAYMENT_ERROR_CODES.PAYMENT_FAILED, message: "Not authorized" },
    })
  })

  it("does not retry when the Blink API call fails", async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) })
    const result = await pay(1000)
    expect(result).toMatchObject({ success: false, sentSats: 0 })
    expect(result.error?.code).toBe(PAYMENT_ERROR_CODES.NETWORK_ERROR)
    expect(mockFetch).toHaveBeenCalledTimes(1)
  })
})

describe("processPayment for LNURL rows", () => {
  it("uses the row's LNURL and ignores client-supplied lnurlData", async () => {
    mockFetch.mockResolvedValueOnce(lnurlPayload({ status: "SUCCESS", errors: [] }))

    const result = await processPayment({
      apiKey: "key",
      senderWalletId: "btc-wallet",
      validationResult: {
        type: "LNURL",
        normalized: LNURL,
        amountSats: 500,
        valid: true,
        lnurlData: { callback: "https://elsewhere.example/cb" },
      },
    })

    expect(result).toMatchObject({ success: true, sentSats: 500 })
    const calls = sentBodies()
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe(API_URL)
    expect(calls[0].body.variables.input).toEqual({
      walletId: "btc-wallet",
      lnurl: LNURL,
      amount: 500,
    })
    expect(JSON.stringify(calls[0].body)).not.toContain("elsewhere.example")
  })

  it("pays an LNURL row that has no lnurlData", async () => {
    mockFetch.mockResolvedValueOnce(lnurlPayload({ status: "SUCCESS", errors: [] }))
    const result = await processPayment({
      apiKey: "key",
      senderWalletId: "btc-wallet",
      validationResult: {
        type: "LNURL",
        normalized: LNURL,
        amountSats: 500,
        valid: true,
      },
    })
    expect(result.success).toBe(true)
  })
})

describe("executeBatchPayments summary", () => {
  it("totals what was actually paid, not the row amounts", async () => {
    mockFetch.mockImplementation(async (_url: string, init: RequestInit) => {
      const { query, variables } = JSON.parse(init.body as string)
      if (query.includes("intraLedgerPaymentSend")) {
        return gqlResponse({
          data: { intraLedgerPaymentSend: { status: "SUCCESS", errors: [] } },
        })
      }
      if (query.includes("lnAddressPaymentSend")) {
        return gqlResponse({
          data: { lnAddressPaymentSend: { status: "SUCCESS", errors: [] } },
        })
      }
      if (query.includes("lnurlPaymentSend")) {
        if (variables.input.amount === 400) {
          return lnurlPayload({
            status: "FAILURE",
            errors: [
              {
                message: "Lnurl service returned an invoice with an invalid amount",
                code: "LNURL_REQUEST_INVOICE_ERROR",
              },
            ],
          })
        }
        return lnurlPayload({
          status: "SUCCESS",
          errors: [],
          transaction: {
            settlementAmount: -302,
            settlementFee: 2,
            settlementCurrency: "BTC",
          },
        })
      }
      throw new Error(`unexpected request: ${query}`)
    })

    const rows: FlatValidationResult[] = [
      {
        rowNumber: 1,
        type: "BLINK",
        normalized: "alice",
        amountSats: 100,
        walletId: "w-alice",
        valid: true,
      },
      {
        rowNumber: 2,
        type: "LN_ADDRESS",
        normalized: "bob@example.com",
        amountSats: 200,
        valid: true,
      },
      { rowNumber: 3, type: "LNURL", normalized: LNURL, amountSats: 300, valid: true },
      { rowNumber: 4, type: "LNURL", normalized: LNURL, amountSats: 400, valid: true },
      {
        rowNumber: 5,
        type: "LNURL",
        normalized: LNURL,
        amountSats: null as unknown as number,
        currency: "USD",
        valid: true,
      },
    ]

    const { summary, results } = await executeBatchPayments({
      apiKey: "key",
      senderWalletId: "btc-wallet",
      validationResults: rows,
    })

    expect(summary).toEqual({
      totalRecipients: 5,
      successful: 3,
      failed: 2,
      totalSentSats: 600,
      totalFeesSats: 2,
    })
    expect(results.map((r) => r.sentSats)).toEqual([100, 200, 300, 0, 0])
    // The USD row with no sats amount never reaches the API
    expect(mockFetch).toHaveBeenCalledTimes(4)
  })
})
