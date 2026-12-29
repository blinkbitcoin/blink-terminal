/** @jest-environment node */

const mockGetWalletInfo = jest.fn()
const mockGetScopes = jest.fn()
const mockBlinkApiCtor = jest.fn()
jest.mock("../../lib/blink-api", () => {
  class BlinkAPI {
    constructor(apiKey: string, apiUrl: string) {
      mockBlinkApiCtor(apiKey, apiUrl)
    }
    getWalletInfo() {
      return mockGetWalletInfo()
    }
    getAuthorizationScopes() {
      return mockGetScopes()
    }
  }
  class BlinkAuthError extends Error {}
  return { __esModule: true, default: BlinkAPI, BlinkAPI, BlinkAuthError }
})

import { BlinkAuthError } from "../../lib/blink-api"
import {
  getOwnedWallets,
  getVoucherApiKey,
  getWriteOwnedWallets,
  toEnvironment,
  VOUCHER_API_KEY_HEADER,
} from "../../lib/voucher-auth"

const req = (value: unknown) =>
  ({ headers: value === undefined ? {} : { [VOUCHER_API_KEY_HEADER]: value } }) as never

beforeEach(() => jest.clearAllMocks())

describe("getVoucherApiKey", () => {
  it("reads and trims the header", () => {
    expect(getVoucherApiKey(req("  blink_key  "))).toBe("blink_key")
  })

  it("uses the first value of a repeated header", () => {
    expect(getVoucherApiKey(req(["blink_a", "blink_b"]))).toBe("blink_a")
  })

  it.each([
    ["missing", undefined],
    ["blank", "   "],
    ["oversized", "k".repeat(513)],
    ["empty array", []],
  ])("returns null when %s", (_name, value) => {
    expect(getVoucherApiKey(req(value))).toBeNull()
  })
})

describe("toEnvironment", () => {
  it.each([
    ["staging", "staging"],
    ["production", "production"],
    [undefined, "production"],
    ["STAGING", "production"],
    [["staging"], "production"],
  ])("%p -> %p", (input, expected) => {
    expect(toEnvironment(input)).toBe(expected)
  })
})

describe("getOwnedWallets", () => {
  it("maps wallet id -> currency and balance from a live Blink lookup", async () => {
    mockGetWalletInfo.mockResolvedValueOnce([
      { id: "w1", walletCurrency: "BTC", balance: 21000 },
      { id: "w2", walletCurrency: "USD", balance: 5000 },
    ])

    const result = await getOwnedWallets("blink_key", "staging")

    expect(result).toEqual({
      ok: true,
      wallets: new Map([
        ["w1", { walletCurrency: "BTC", balance: 21000 }],
        ["w2", { walletCurrency: "USD", balance: 5000 }],
      ]),
    })
    expect(mockBlinkApiCtor).toHaveBeenCalledWith(
      "blink_key",
      "https://api.staging.blink.sv/graphql",
    )
  })

  it("fails closed when a wallet row has no finite balance", async () => {
    mockGetWalletInfo.mockResolvedValueOnce([
      { id: "w1", walletCurrency: "BTC" }, // balance missing
    ])
    await expect(getOwnedWallets("blink_key", "production")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    })
  })

  it("reports a key Blink refuses as invalid", async () => {
    mockGetWalletInfo.mockRejectedValueOnce(new BlinkAuthError("rejected (401)"))
    await expect(getOwnedWallets("blink_key", "production")).resolves.toEqual({
      ok: false,
      reason: "invalid",
    })
  })

  it.each([
    [
      "a transport/5xx error",
      () => mockGetWalletInfo.mockRejectedValueOnce(new Error("502")),
    ],
    ["a malformed response", () => mockGetWalletInfo.mockResolvedValueOnce(null)],
  ])("reports %s as unavailable", async (_name, arrange) => {
    arrange()
    await expect(getOwnedWallets("blink_key", "production")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    })
  })

  it("does not cache: every call hits Blink", async () => {
    mockGetWalletInfo.mockResolvedValue([{ id: "w1", walletCurrency: "BTC" }])
    await getOwnedWallets("blink_key", "production")
    await getOwnedWallets("blink_key", "production")
    expect(mockGetWalletInfo).toHaveBeenCalledTimes(2)
  })
})

describe("getWriteOwnedWallets", () => {
  const wallets = [{ id: "w1", walletCurrency: "BTC", balance: 21000 }]

  it("returns the owned wallets for a WRITE key", async () => {
    mockGetScopes.mockResolvedValueOnce(["READ", "RECEIVE", "WRITE"])
    mockGetWalletInfo.mockResolvedValueOnce(wallets)

    const result = await getWriteOwnedWallets("blink_key", "staging")

    expect(result).toEqual({
      ok: true,
      wallets: new Map([["w1", { walletCurrency: "BTC", balance: 21000 }]]),
    })
    expect(mockBlinkApiCtor).toHaveBeenCalledWith(
      "blink_key",
      "https://api.staging.blink.sv/graphql",
    )
  })

  it.each([
    ["READ", ["READ"]],
    ["READ+RECEIVE", ["READ", "RECEIVE"]],
    ["no", []],
  ])("refuses a key with %s scopes without reading wallets", async (_name, scopes) => {
    mockGetScopes.mockResolvedValueOnce(scopes)
    await expect(getWriteOwnedWallets("blink_key", "production")).resolves.toEqual({
      ok: false,
      reason: "no-write-scope",
    })
    expect(mockGetWalletInfo).not.toHaveBeenCalled()
  })

  it("reports a key Blink refuses as invalid", async () => {
    mockGetScopes.mockRejectedValueOnce(new BlinkAuthError("rejected (401)"))
    await expect(getWriteOwnedWallets("blink_key", "production")).resolves.toEqual({
      ok: false,
      reason: "invalid",
    })
  })

  it.each([
    [
      "a transport/5xx error",
      () => mockGetScopes.mockRejectedValueOnce(new Error("502")),
    ],
    ["a malformed response", () => mockGetScopes.mockResolvedValueOnce(undefined)],
  ])("reports %s as unavailable", async (_name, arrange) => {
    arrange()
    await expect(getWriteOwnedWallets("blink_key", "production")).resolves.toEqual({
      ok: false,
      reason: "unavailable",
    })
    expect(mockGetWalletInfo).not.toHaveBeenCalled()
  })

  it("does not cache: every call checks the scopes", async () => {
    mockGetScopes.mockResolvedValue(["WRITE"])
    mockGetWalletInfo.mockResolvedValue(wallets)
    await getWriteOwnedWallets("blink_key", "production")
    await getWriteOwnedWallets("blink_key", "production")
    expect(mockGetScopes).toHaveBeenCalledTimes(2)
  })
})
