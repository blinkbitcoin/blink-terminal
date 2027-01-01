/**
 * @jest-environment node
 *
 * Security tests for POST /api/auth/verify-ownership (external-signer login).
 *
 * Pre-hardening risk: the endpoint verified that *a* challenge was signed but
 * minted a session for whatever pubkey signed it, with the challenge not bound
 * to that pubkey. Post-hardening invariants verified here:
 *
 *   - the verified signer pubkey is passed to verifyChallenge (binding)
 *   - a failed/mismatched challenge binding yields 401 and NO session
 *   - only kind 22242 is accepted (no 27235 fallback)
 *   - the relay tag must be the configured app origin, never a header-derived one
 *   - the challenge is the non-empty content; a challenge tag must repeat it
 *   - a valid flow mints a session for nostr:<pubkey>
 *
 * Schnorr signature verification is mocked at the @noble/curves boundary so the
 * test exercises the authorization logic, not the curve math. The event id IS
 * computed for real, so id-tampering is still covered.
 */

import crypto from "crypto"

import type { NextApiRequest, NextApiResponse } from "next"

jest.mock("../../lib/rate-limit", () => ({
  withRateLimit: (h: unknown) => h,
  RATE_LIMIT_AUTH: { max: 10 },
}))

// Mock the Schnorr verify so we control signature validity deterministically.
let schnorrValid = true
jest.mock("@noble/curves/secp256k1", () => ({
  schnorr: {
    verify: () => schnorrValid,
  },
}))

const mockVerifyChallenge = jest.fn()
jest.mock("../../lib/auth/challengeStore", () => ({
  verifyChallenge: (...a: unknown[]) => mockVerifyChallenge(...a),
}))

const mockGenerateSession = jest.fn((..._a: unknown[]) => "session-jwt")
jest.mock("../../lib/auth", () => ({
  __esModule: true,
  default: {
    generateSession: (...a: unknown[]) => mockGenerateSession(...a),
  },
}))

import handler from "../../pages/api/auth/verify-ownership"

function realEventId(ev: {
  pubkey: string
  created_at: number
  kind: number
  tags: string[][]
  content: string
}): string {
  const serialized = JSON.stringify([
    0,
    ev.pubkey,
    ev.created_at,
    ev.kind,
    ev.tags,
    ev.content,
  ])
  return crypto.createHash("sha256").update(serialized).digest("hex")
}

const PUBKEY = "a".repeat(64)
const SIG = "f".repeat(128)
const CHALLENGE = "blinkpos:1700000000:deadbeef"
const PROD_ORIGIN = "https://terminal.blinkbtc.com"

function buildSignedEvent(
  overrides: Partial<{
    pubkey: string
    kind: number
    content: string
    created_at: number
    tags: string[][]
    sig: string
    id: string
  }> = {},
) {
  const base = {
    pubkey: overrides.pubkey ?? PUBKEY,
    created_at: overrides.created_at ?? Math.floor(Date.now() / 1000),
    kind: overrides.kind ?? 22242,
    tags: overrides.tags ?? [
      ["relay", PROD_ORIGIN],
      ["challenge", CHALLENGE],
    ],
    content: overrides.content ?? CHALLENGE,
  }
  const id = overrides.id ?? realEventId(base)
  return { ...base, id, sig: overrides.sig ?? SIG }
}

const VALID_SECRET = "s".repeat(64)

function mockReqRes(
  body: unknown,
  cookies: Record<string, string> = {},
  reqHeaders: Record<string, string> = {},
) {
  const req = { method: "POST", body, headers: reqHeaders, cookies } as NextApiRequest
  const headers: Record<string, string | string[]> = {}
  const res = {
    _status: 200,
    _json: null as any,
    setHeader(k: string, v: string | string[]) {
      headers[k.toLowerCase()] = v
    },
    getHeader(k: string) {
      return headers[k.toLowerCase()]
    },
    status(code: number) {
      this._status = code
      return this
    },
    json(payload: unknown) {
      this._json = payload
      return this
    },
  }
  return {
    req,
    res: res as unknown as NextApiResponse & {
      _status: number
      _json: any
      getHeader: (k: string) => string | string[] | undefined
    },
  }
}

/** Set-Cookie may be a string or array; flatten to a single string for assertions. */
function cookieStr(v: string | number | string[] | undefined): string {
  if (!v) return ""
  return Array.isArray(v) ? v.join("\n") : String(v)
}

const WITH_SECRET = { "blinkpos-challenge": VALID_SECRET }

const env = process.env as Record<string, string | undefined>
const ENV_KEYS = [
  "NODE_ENV",
  "BLINK_ENVIRONMENT",
  "NEXT_PUBLIC_BASE_URL",
  "APP_ORIGIN",
] as const
const savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, env[k]]))

beforeEach(() => {
  jest.clearAllMocks()
  schnorrValid = true
  mockVerifyChallenge.mockResolvedValue({ valid: true })
  delete env.BLINK_ENVIRONMENT
  delete env.NEXT_PUBLIC_BASE_URL
  delete env.APP_ORIGIN
})

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete env[k]
    else env[k] = savedEnv[k]
  }
})

async function submit(ev: ReturnType<typeof buildSignedEvent>, headers = {}) {
  const { req, res } = mockReqRes({ signedEvent: ev }, WITH_SECRET, headers)
  await handler(req, res)
  return res
}

function expectRejected(res: { _status: number; _json: any }, error: RegExp) {
  expect(res._status).toBe(401)
  expect(res._json.error).toMatch(error)
  expect(mockVerifyChallenge).not.toHaveBeenCalled()
  expect(mockGenerateSession).not.toHaveBeenCalled()
}

describe("verify-ownership security", () => {
  it("passes the signer pubkey AND the challenge-cookie secret to verifyChallenge", async () => {
    const { req, res } = mockReqRes({ signedEvent: buildSignedEvent() }, WITH_SECRET)
    await handler(req, res)
    expect(res._status).toBe(200)
    expect(mockVerifyChallenge).toHaveBeenCalledWith(CHALLENGE, PUBKEY, VALID_SECRET)
    expect(mockGenerateSession).toHaveBeenCalledWith(`nostr:${PUBKEY}`)
    const setCookie = cookieStr(res.getHeader("Set-Cookie"))
    expect(setCookie).toContain("auth-token=")
    // The consumed challenge cookie is cleared on success.
    expect(setCookie).toContain("blinkpos-challenge=;")
  })

  it("SECURITY: passes undefined secret when no challenge cookie is present", async () => {
    // The bot's exact scenario: a valid signed event submitted from a browser
    // that never requested the challenge (no secret cookie). The handler still
    // calls verifyChallenge, but with no secret — the store rejects it. Here we
    // assert the secret is threaded through as undefined.
    const { req, res } = mockReqRes({ signedEvent: buildSignedEvent() } /* no cookie */)
    mockVerifyChallenge.mockResolvedValue({
      valid: false,
      error: "Challenge secret mismatch",
    })
    await handler(req, res)
    expect(mockVerifyChallenge).toHaveBeenCalledWith(CHALLENGE, PUBKEY, undefined)
    expect(res._status).toBe(401)
    expect(mockGenerateSession).not.toHaveBeenCalled()
    expect(cookieStr(res.getHeader("Set-Cookie"))).not.toContain("auth-token=")
  })

  it("SECURITY: 401 and no session when challenge binding fails", async () => {
    mockVerifyChallenge.mockResolvedValue({
      valid: false,
      error: "Challenge bound to a different pubkey",
    })
    const { req, res } = mockReqRes({ signedEvent: buildSignedEvent() })
    await handler(req, res)
    expect(res._status).toBe(401)
    expect(mockGenerateSession).not.toHaveBeenCalled()
    expect(res.getHeader("Set-Cookie")).toBeUndefined()
  })

  it("SECURITY: rejects an invalid signature (401, no challenge consumed)", async () => {
    schnorrValid = false
    const { req, res } = mockReqRes({ signedEvent: buildSignedEvent() })
    await handler(req, res)
    expect(res._status).toBe(401)
    expect(mockVerifyChallenge).not.toHaveBeenCalled()
    expect(mockGenerateSession).not.toHaveBeenCalled()
  })

  it("SECURITY: rejects a tampered event id before signature check", async () => {
    const ev = buildSignedEvent({ id: "0".repeat(64) })
    const { req, res } = mockReqRes({ signedEvent: ev })
    await handler(req, res)
    expect(res._status).toBe(400)
    expect(mockVerifyChallenge).not.toHaveBeenCalled()
  })

  it("rejects kind 27235 (no NIP-98 fallback on this endpoint)", async () => {
    const ev = buildSignedEvent({ kind: 27235 })
    const { req, res } = mockReqRes({ signedEvent: ev })
    await handler(req, res)
    expect(res._status).toBe(400)
    expect(res._json.details).toMatch(/22242/)
    expect(mockVerifyChallenge).not.toHaveBeenCalled()
  })

  it("rejects a challenge not prefixed with blinkpos:", async () => {
    const ev = buildSignedEvent({
      content: "evil:challenge",
      tags: [
        ["relay", PROD_ORIGIN],
        ["challenge", "evil:challenge"],
      ],
    })
    const { req, res } = mockReqRes({ signedEvent: ev })
    await handler(req, res)
    expect(res._status).toBe(400)
    expect(mockVerifyChallenge).not.toHaveBeenCalled()
  })

  it("returns 400 when signedEvent is missing", async () => {
    const { req, res } = mockReqRes({})
    await handler(req, res)
    expect(res._status).toBe(400)
  })
})

describe("verify-ownership relay binding", () => {
  it("accepts the configured origin as relay (trailing slash tolerated)", async () => {
    const res = await submit(
      buildSignedEvent({
        tags: [
          ["relay", `${PROD_ORIGIN}/`],
          ["challenge", CHALLENGE],
        ],
      }),
    )
    expect(res._status).toBe(200)
    expect(mockGenerateSession).toHaveBeenCalledWith(`nostr:${PUBKEY}`)
  })

  it("SECURITY: rejects an event signed for a foreign relay", async () => {
    const ev = buildSignedEvent({
      tags: [
        ["relay", "wss://relay.example.com"],
        ["challenge", CHALLENGE],
      ],
    })
    expectRejected(await submit(ev), /relay/)
  })

  it("accepts a pay host as relay", async () => {
    const ev = buildSignedEvent({
      tags: [
        ["relay", "https://pay.blink.sv"],
        ["challenge", CHALLENGE],
      ],
    })
    expect((await submit(ev))._status).toBe(200)
  })

  it("accepts a staging pay host as relay when BLINK_ENVIRONMENT=staging", async () => {
    env.BLINK_ENVIRONMENT = "staging"
    const ev = buildSignedEvent({
      tags: [
        ["relay", "https://pay.staging.blink.sv"],
        ["challenge", CHALLENGE],
      ],
    })
    expect((await submit(ev))._status).toBe(200)
  })

  it("SECURITY: rejects pay hosts as relay when APP_ORIGIN is set", async () => {
    env.APP_ORIGIN = "https://pos.example.org"
    const ev = buildSignedEvent({
      tags: [
        ["relay", "https://pay.blink.sv"],
        ["challenge", CHALLENGE],
      ],
    })
    expectRejected(await submit(ev), /relay/)
  })

  it("SECURITY: rejects an event with no relay tag", async () => {
    expectRejected(
      await submit(buildSignedEvent({ tags: [["challenge", CHALLENGE]] })),
      /relay/,
    )
  })

  it("SECURITY: rejects when any relay tag is foreign", async () => {
    const ev = buildSignedEvent({
      tags: [
        ["relay", PROD_ORIGIN],
        ["relay", "wss://relay.example.com"],
        ["challenge", CHALLENGE],
      ],
    })
    expectRejected(await submit(ev), /relay/)
  })

  it("SECURITY: ignores X-Forwarded-Host when deciding the expected origin", async () => {
    const ev = buildSignedEvent({
      tags: [
        ["relay", "https://relay.example.com"],
        ["challenge", CHALLENGE],
      ],
    })
    const headers = {
      "host": "relay.example.com",
      "x-forwarded-host": "relay.example.com",
      "x-forwarded-proto": "https",
    }
    expectRejected(await submit(ev, headers), /relay/)
  })

  it("uses the staging origin when BLINK_ENVIRONMENT=staging", async () => {
    env.BLINK_ENVIRONMENT = "staging"
    const stagingTags = (relay: string) => [
      ["relay", relay],
      ["challenge", CHALLENGE],
    ]
    const ok = await submit(
      buildSignedEvent({ tags: stagingTags("https://terminal.staging.blinkbtc.com") }),
    )
    expect(ok._status).toBe(200)

    jest.clearAllMocks()
    expectRejected(
      await submit(buildSignedEvent({ tags: stagingTags(PROD_ORIGIN) })),
      /relay/,
    )
  })

  it("uses NEXT_PUBLIC_BASE_URL as the origin when set", async () => {
    env.NEXT_PUBLIC_BASE_URL = "https://pos.example.org/"
    const tags = (relay: string) => [
      ["relay", relay],
      ["challenge", CHALLENGE],
    ]
    expect(
      (await submit(buildSignedEvent({ tags: tags("https://pos.example.org") })))._status,
    ).toBe(200)

    jest.clearAllMocks()
    expectRejected(await submit(buildSignedEvent({ tags: tags(PROD_ORIGIN) })), /relay/)
  })

  it("uses APP_ORIGIN at runtime, ahead of NEXT_PUBLIC_BASE_URL", async () => {
    env.APP_ORIGIN = "https://pos.example.org/"
    env.NEXT_PUBLIC_BASE_URL = "https://build.example.org"
    const tags = (relay: string) => [
      ["relay", relay],
      ["challenge", CHALLENGE],
    ]
    expect(
      (await submit(buildSignedEvent({ tags: tags("https://pos.example.org") })))._status,
    ).toBe(200)

    jest.clearAllMocks()
    expectRejected(
      await submit(buildSignedEvent({ tags: tags("https://build.example.org") })),
      /relay/,
    )
  })

  it("accepts a loopback request origin under next dev only", async () => {
    const ev = buildSignedEvent({
      tags: [
        ["relay", "http://localhost:3000"],
        ["challenge", CHALLENGE],
      ],
    })
    expectRejected(await submit(ev, { host: "localhost:3000" }), /relay/)

    jest.clearAllMocks()
    env.NODE_ENV = "development"
    expect((await submit(ev, { host: "localhost:3000" }))._status).toBe(200)
  })

  it("SECURITY: a non-loopback Host under next dev still needs the configured origin", async () => {
    env.NODE_ENV = "development"
    const ev = buildSignedEvent({
      tags: [
        ["relay", "https://relay.example.com"],
        ["challenge", CHALLENGE],
      ],
    })
    expectRejected(await submit(ev, { host: "relay.example.com" }), /relay/)
  })
})

describe("verify-ownership challenge binding", () => {
  it("SECURITY: rejects empty content even with a valid challenge tag", async () => {
    expectRejected(await submit(buildSignedEvent({ content: "" })), /challenge/i)
  })

  it("SECURITY: rejects content that differs from the challenge tag", async () => {
    const ev = buildSignedEvent({
      content: "blinkpos:1700000000:other",
      tags: [
        ["relay", PROD_ORIGIN],
        ["challenge", CHALLENGE],
      ],
    })
    expectRejected(await submit(ev), /challenge/i)
  })

  it("accepts content = challenge with no challenge tag", async () => {
    const res = await submit(buildSignedEvent({ tags: [["relay", PROD_ORIGIN]] }))
    expect(res._status).toBe(200)
    expect(mockVerifyChallenge).toHaveBeenCalledWith(CHALLENGE, PUBKEY, VALID_SECRET)
  })
})
