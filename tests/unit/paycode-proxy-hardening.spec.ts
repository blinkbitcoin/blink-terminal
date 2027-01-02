/** @jest-environment node */

/**
 * blink-wip#1690 item 2: the paycode routes take the username as a path
 * segment and the amount as a query value. Both must be validated before they
 * reach core or any URL we build.
 *
 * blink-wip#3127: the paycode routes answer with the terminal's own LNURL-pay
 * handler against this environment's Blink API, never pay.blink.sv.
 */

import crypto from "crypto"

jest.mock("../../lib/rate-limit", () => ({
  withRateLimit: (handler: unknown) => handler,
  RATE_LIMIT_PUBLIC: {},
}))

import { isValidBlinkUsername } from "../../lib/paycode-lnurl"
import lnurlpHandler from "../../pages/api/paycode/lnurlp/[username]"
import callbackHandler from "../../pages/api/paycode/lnurlp/callback/[username]"

type Handler = (req: never, res: never) => unknown

const call = async (handler: Handler, query: Record<string, unknown>, method = "GET") => {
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
    end() {
      return this
    },
  }
  await handler(
    { method, query, headers: { host: "terminal.example" } } as never,
    res as never,
  )
  return res
}

const fetchMock = jest.fn(async (_url: unknown, init?: { body?: string }) => {
  const { query, variables } = JSON.parse(init?.body ?? "{}")
  let data: Record<string, unknown> = {}
  if (query.includes("accountDefaultWallet")) {
    data = { accountDefaultWallet: { id: "wallet-1", currency: "BTC" } }
  } else if (query.includes("lnInvoiceCreateOnBehalfOfRecipient")) {
    data = {
      lnInvoiceCreateOnBehalfOfRecipient: {
        invoice: {
          paymentRequest: "lntbs10n1test",
          paymentHash: "ab".repeat(32),
          satoshis: Number(variables.input.amount),
        },
      },
    }
  }
  return { ok: true, json: async () => ({ data }) }
})

const fetchedPayBlinkSv = () =>
  fetchMock.mock.calls.some(([url]) => String(url).includes("pay.blink.sv"))

const invoiceCalls = () =>
  fetchMock.mock.calls.filter(([, init]) =>
    String(init?.body).includes("lnInvoiceCreateOnBehalfOfRecipient"),
  )

beforeEach(() => {
  fetchMock.mockClear()
  global.fetch = fetchMock as unknown as typeof fetch
  jest.spyOn(console, "log").mockImplementation(() => {})
  jest.spyOn(console, "error").mockImplementation(() => {})
})

describe("validators", () => {
  it("accepts Blink usernames and rejects path/query characters", () => {
    for (const ok of ["alice", "bob_42", "ABC"])
      expect(isValidBlinkUsername(ok)).toBe(true)
    for (const bad of [
      "..%2Fother",
      "../other",
      "alice/callback",
      "alice?x=1",
      "alice&y=2",
      "ab",
      "a".repeat(51),
      "",
      ["alice"],
      undefined,
    ]) {
      expect(isValidBlinkUsername(bad)).toBe(false)
    }
  })
})

describe("callback/[username]", () => {
  it("creates the invoice with the terminal's own Blink API", async () => {
    const res = await call(callbackHandler as Handler, {
      username: "alice",
      amount: "1000",
      comment: "hi & bye",
    })
    expect(res.statusCode).toBe(200)
    expect(res.body.pr).toBe("lntbs10n1test")
    expect(invoiceCalls()).toHaveLength(1)
    expect(fetchedPayBlinkSv()).toBe(false)
  })

  it("rejects a traversing username without calling core", async () => {
    for (const username of ["..%2Fother", "../other", "alice/callback", "alice?x=1"]) {
      const res = await call(callbackHandler as Handler, { username, amount: "1000" })
      expect(res.body).toEqual({ status: "ERROR", reason: "Invalid username format" })
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("rejects an amount carrying extra parameters without calling core", async () => {
    for (const amount of ["1000&comment=injected", ["1000", "2000"], "1e6"]) {
      const res = await call(callbackHandler as Handler, { username: "alice", amount })
      expect(res.body.status).toBe("ERROR")
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("rejects array-valued comments", async () => {
    const res = await call(callbackHandler as Handler, {
      username: "alice",
      amount: "1000",
      comment: ["a", "b"],
    })
    expect(res.body).toEqual({ status: "ERROR", reason: "Invalid comment" })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("answers a CORS preflight", async () => {
    const res = await call(callbackHandler as Handler, {}, "OPTIONS")
    expect(res.statusCode).toBe(200)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("[username] pay request", () => {
  it("rejects a traversing username without calling core", async () => {
    const res = await call(lnurlpHandler as Handler, { username: "../other" })
    expect(res.body).toEqual({ status: "ERROR", reason: "Invalid username format" })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("resolves the user with the terminal's own Blink API and our callback", async () => {
    const res = await call(lnurlpHandler as Handler, { username: "alice" })
    expect(res.statusCode).toBe(200)
    expect(res.body.tag).toBe("payRequest")
    expect(fetchedPayBlinkSv()).toBe(false)
    expect(res.body.callback).toBe(
      "https://terminal.example/api/paycode/lnurlp/callback/alice",
    )
  })

  it("sets min = max for a fixed amount (pay-050)", async () => {
    const res = await call(lnurlpHandler as Handler, {
      username: "alice",
      amount: "1000",
    })
    expect(res.body.minSendable).toBe(1000000)
    expect(res.body.maxSendable).toBe(1000000)
  })

  it("leaves text/identifier out, so Blink wallets keep the fixed amount", async () => {
    const res = await call(lnurlpHandler as Handler, {
      username: "alice",
      amount: "1000",
    })
    expect(JSON.parse(String(res.body.metadata))).toEqual([
      ["text/plain", "Payment to alice"],
    ])
  })

  it("the callback's description hash commits to the pay request's metadata", async () => {
    const payRequest = await call(lnurlpHandler as Handler, {
      username: "alice",
      amount: "1000",
    })
    await call(callbackHandler as Handler, { username: "alice", amount: "1000000" })
    const input = JSON.parse(String(invoiceCalls()[0][1]?.body)).variables.input
    expect(input.descriptionHash).toBe(
      crypto.createHash("sha256").update(String(payRequest.body.metadata)).digest("hex"),
    )
  })
})
