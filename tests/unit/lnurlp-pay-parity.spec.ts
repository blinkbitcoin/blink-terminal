/** @jest-environment node */

/**
 * blink-wip#3126: the terminal's LNURL-pay answers wallets the way
 * pay.blink.sv does (description hash, fixed amounts, JSON verify, 280-char
 * comments, 50-char usernames, no per-IP limit).
 */

import crypto from "crypto"

import wellKnownHandler from "../../pages/api/.well-known/lnurlp/[username]"
import callbackHandler from "../../pages/api/lnurlp/[username]/callback"
import verifyHandler from "../../pages/api/lnurlp/[username]/verify/[paymentHash]"

type Handler = (req: never, res: never) => unknown

const PAYMENT_HASH = "ab".repeat(32)

const call = async (
  handler: Handler,
  query: Record<string, unknown>,
  ip = "203.0.113.7",
) => {
  const res = {
    statusCode: 200,
    body: undefined as unknown as Record<string, unknown>,
    setHeader() {},
    status(code: number) {
      this.statusCode = code
      return this
    },
    json(payload: Record<string, unknown>) {
      this.body = payload
      return this
    },
  }
  await handler(
    {
      method: "GET",
      query,
      headers: { "host": "terminal.example", "x-real-ip": ip },
      socket: { remoteAddress: ip },
    } as never,
    res as never,
  )
  return res
}

let paymentStatus: Record<string, unknown> | null = null
let priceAvailable = true

const fetchMock = jest.fn(async (_url: unknown, init?: { body?: string }) => {
  const { query, variables } = JSON.parse(init?.body ?? "{}")
  let data: Record<string, unknown> = {}
  if (query.includes("accountDefaultWallet")) {
    data = { accountDefaultWallet: { id: "wallet-1", currency: "BTC" } }
  } else if (query.includes("realtimePrice")) {
    if (!priceAvailable) return { ok: false, status: 503, text: async () => "down" }
    // 0.1 US cents per sat (USD 100k per BTC)
    data = { realtimePrice: { btcSatPrice: { base: 100_000_000_000, offset: 12 } } }
  } else if (query.includes("lnInvoiceCreateOnBehalfOfRecipient")) {
    data = {
      lnInvoiceCreateOnBehalfOfRecipient: {
        invoice: {
          paymentRequest: "lnbc210n1test",
          paymentHash: PAYMENT_HASH,
          satoshis: Number(variables.input.amount),
        },
      },
    }
  } else if (query.includes("lnInvoicePaymentStatusByHash")) {
    data = { lnInvoicePaymentStatusByHash: paymentStatus }
  }
  return { ok: true, json: async () => ({ data }) }
})

const invoiceInput = () => {
  const mutation = fetchMock.mock.calls.find(([, init]) =>
    String(init?.body).includes("lnInvoiceCreateOnBehalfOfRecipient"),
  )
  return JSON.parse(String(mutation?.[1]?.body)).variables.input
}

beforeEach(() => {
  fetchMock.mockClear()
  paymentStatus = null
  priceAvailable = true
  global.fetch = fetchMock as unknown as typeof fetch
  jest.spyOn(console, "log").mockImplementation(() => {})
  jest.spyOn(console, "error").mockImplementation(() => {})
})

// Each test gets its own IP so the (absent) per-IP limit can't leak between tests.
let ipCounter = 0
const nextIp = () => `198.51.100.${++ipCounter}`

describe("E1 · description hash (pay-040)", () => {
  it("creates the invoice with the SHA-256 of the pay request's metadata", async () => {
    const payRequest = await call(wellKnownHandler, { username: "test" }, nextIp())
    const callback = await call(
      callbackHandler,
      { username: "test", amount: "21000" },
      nextIp(),
    )

    expect(callback.statusCode).toBe(200)
    const input = invoiceInput()
    expect(input.amount).toBe("21")
    expect(input.descriptionHash).toBe(
      crypto.createHash("sha256").update(String(payRequest.body.metadata)).digest("hex"),
    )
    // No comment, no memo (as on pay)
    expect(input).not.toHaveProperty("memo")
  })
})

describe("E2 · fixed amounts from ?amount=&currency= (pay-041)", () => {
  it("converts USD 1.00 with the realtime price and sets min = max", async () => {
    const res = await call(
      wellKnownHandler,
      { username: "test", amount: "100", currency: "USD" },
      nextIp(),
    )

    expect(res.statusCode).toBe(200)
    // 100 cents / 0.1 cents per sat = 1000 sats
    expect(res.body.minSendable).toBe(1_000_000)
    expect(res.body.maxSendable).toBe(1_000_000)
  })

  it("takes a BTC or currency-less amount as sats", async () => {
    for (const currency of ["BTC", undefined]) {
      const res = await call(
        wellKnownHandler,
        { username: "test", amount: "21", currency },
        nextIp(),
      )
      expect(res.body.minSendable).toBe(21_000)
      expect(res.body.maxSendable).toBe(21_000)
    }
  })

  it("stays variable without a usable amount", async () => {
    for (const amount of [undefined, "0", "-5", "abc", "1.5"]) {
      const res = await call(wellKnownHandler, { username: "test", amount }, nextIp())
      expect(res.body.minSendable).toBe(1000)
      expect(res.body.maxSendable).toBe(100_000_000_000)
    }
  })

  it("fails rather than going variable when the price is unavailable", async () => {
    priceAvailable = false
    const res = await call(
      wellKnownHandler,
      { username: "test", amount: "100", currency: "USD" },
      nextIp(),
    )

    expect(res.statusCode).toBe(500)
    expect(res.body).not.toHaveProperty("minSendable")
  })
})

describe("E3 · JSON verify (pay-042)", () => {
  it("points the callback's verify at the JSON endpoint", async () => {
    const res = await call(
      callbackHandler,
      { username: "test", amount: "21000" },
      nextIp(),
    )

    expect(res.body.verify).toBe(
      `https://terminal.example/api/lnurlp/test/verify/${PAYMENT_HASH}`,
    )
  })

  it("reports an unpaid invoice as not settled", async () => {
    paymentStatus = { status: "PENDING", paymentRequest: "lnbc210n1test" }
    const res = await call(
      verifyHandler,
      { username: "test", paymentHash: PAYMENT_HASH },
      nextIp(),
    )

    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({
      status: "OK",
      settled: false,
      preimage: null,
      pr: "lnbc210n1test",
    })
    const { variables } = JSON.parse(String(fetchMock.mock.calls[0][1]?.body))
    expect(variables).toEqual({ input: { paymentHash: PAYMENT_HASH } })
  })

  it("reports a paid invoice with its preimage", async () => {
    paymentStatus = {
      status: "PAID",
      paymentRequest: "lnbc210n1test",
      paymentPreimage: "cd".repeat(32),
    }
    const res = await call(
      verifyHandler,
      { username: "test", paymentHash: PAYMENT_HASH },
      nextIp(),
    )

    expect(res.body).toEqual({
      status: "OK",
      settled: true,
      preimage: "cd".repeat(32),
      pr: "lnbc210n1test",
    })
  })

  it("reports an expired invoice as an error", async () => {
    paymentStatus = { status: "EXPIRED", paymentRequest: "lnbc210n1test" }
    const res = await call(
      verifyHandler,
      { username: "test", paymentHash: PAYMENT_HASH },
      nextIp(),
    )

    expect(res.body).toEqual({ status: "ERROR", reason: "Invoice expired." })
  })

  it("rejects a malformed payment hash without calling core", async () => {
    const res = await call(
      verifyHandler,
      { username: "test", paymentHash: "../../graphql" },
      nextIp(),
    )

    expect(res.statusCode).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("E4 · 280-character comments and 50-character usernames (pay-043)", () => {
  it("allows 280-character comments", async () => {
    const res = await call(wellKnownHandler, { username: "test" }, nextIp())

    expect(res.body.commentAllowed).toBe(280)
  })

  it("accepts a 280-character comment and puts it in the memo", async () => {
    const comment = "c".repeat(280)
    const res = await call(
      callbackHandler,
      { username: "test", amount: "21000", comment },
      nextIp(),
    )

    expect(res.statusCode).toBe(200)
    expect(res.body.pr).toBe("lnbc210n1test")
    expect(invoiceInput().memo).toBe(comment)
  })

  it("rejects a 281-character comment", async () => {
    const res = await call(
      callbackHandler,
      { username: "test", amount: "21000", comment: "c".repeat(281) },
      nextIp(),
    )

    expect(res.statusCode).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("resolves a 40-character username and rejects a 51-character one", async () => {
    const forty = "a_merchant_with_a_forty_character_name_x"
    expect(forty).toHaveLength(40)

    const ok = await call(wellKnownHandler, { username: forty }, nextIp())
    expect(ok.statusCode).toBe(200)
    expect(ok.body.tag).toBe("payRequest")

    const tooLong = await call(wellKnownHandler, { username: "a".repeat(51) }, nextIp())
    expect(tooLong.statusCode).toBe(400)
  })
})

describe("E5 · no per-IP limit on LNURL routes (pay-044)", () => {
  it("answers 60 requests a minute from one IP on every LNURL route", async () => {
    paymentStatus = { status: "PENDING", paymentRequest: "lnbc210n1test" }
    const ip = "192.0.2.44"
    const statuses: number[] = []
    for (let i = 0; i < 60; i++) {
      statuses.push((await call(wellKnownHandler, { username: "test" }, ip)).statusCode)
      statuses.push(
        (await call(callbackHandler, { username: "test", amount: "21000" }, ip))
          .statusCode,
      )
      statuses.push(
        (await call(verifyHandler, { username: "test", paymentHash: PAYMENT_HASH }, ip))
          .statusCode,
      )
    }

    expect(statuses).toHaveLength(180)
    expect(statuses).not.toContain(429)
  })
})
