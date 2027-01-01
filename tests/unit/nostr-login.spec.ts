/**
 * @jest-environment node
 *
 * POST /api/auth/nostr-login: the NIP-98 `u` tag must name this app's
 * configured origin, whatever Host / X-Forwarded-Host the request claims.
 */

import { schnorr } from "@noble/curves/secp256k1"
import { sha256 } from "@noble/hashes/sha256"

import type { NextApiRequest, NextApiResponse } from "next"

jest.mock("../../lib/rate-limit", () => ({
  withRateLimit: (h: unknown) => h,
  RATE_LIMIT_AUTH: { max: 10 },
}))

const mockGenerateSession = jest.fn((..._a: unknown[]) => "session-jwt")
jest.mock("../../lib/auth", () => ({
  __esModule: true,
  default: {
    generateSession: (...a: unknown[]) => mockGenerateSession(...a),
  },
}))

import Nip98Verifier from "../../lib/nostr/Nip98Verifier"
import handler from "../../pages/api/auth/nostr-login"

const PRIVKEY = new Uint8Array(32).fill(7)
const PATH = "/api/auth/nostr-login"

function toHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex")
}

function authHeaderFor(url: string): string {
  const event = {
    pubkey: toHex(schnorr.getPublicKey(PRIVKEY)),
    created_at: Math.floor(Date.now() / 1000),
    kind: 27235,
    tags: [
      ["u", url],
      ["method", "POST"],
    ],
    content: "",
  }
  const serialized = JSON.stringify([
    0,
    event.pubkey,
    event.created_at,
    event.kind,
    event.tags,
    event.content,
  ])
  const id = toHex(sha256(new TextEncoder().encode(serialized)))
  const sig = toHex(schnorr.sign(id, PRIVKEY))
  return Nip98Verifier.createAuthHeader({ ...event, id, sig } as Parameters<
    typeof Nip98Verifier.createAuthHeader
  >[0])
}

async function login(url: string, headers: Record<string, string>) {
  const req = {
    method: "POST",
    url: PATH,
    headers: { ...headers, authorization: authHeaderFor(url) },
  } as unknown as NextApiRequest
  const res = {
    _status: 200,
    _json: null as any,
    setHeader: jest.fn(),
    status(code: number) {
      this._status = code
      return this
    },
    json(payload: unknown) {
      this._json = payload
      return this
    },
  }
  await handler(req, res as unknown as NextApiResponse)
  return res
}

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

const SPOOFED = {
  "host": "relay.example.com",
  "x-forwarded-host": "relay.example.com",
  "x-forwarded-proto": "https",
}

describe("POST /api/auth/nostr-login origin binding", () => {
  it("accepts a u URL on the configured origin", async () => {
    const res = await login(`https://terminal.blinkbtc.com${PATH}`, {
      host: "terminal.blinkbtc.com",
    })
    expect(res._status).toBe(200)
    expect(mockGenerateSession).toHaveBeenCalled()
  })

  it("SECURITY: rejects a u URL for another host even if X-Forwarded-Host claims it", async () => {
    const res = await login(`https://relay.example.com${PATH}`, SPOOFED)
    expect(res._status).toBe(401)
    expect(res._json.details).toMatch(/URL mismatch/)
    expect(mockGenerateSession).not.toHaveBeenCalled()
  })

  it("uses the staging origin when BLINK_ENVIRONMENT=staging", async () => {
    env.BLINK_ENVIRONMENT = "staging"
    const res = await login(`https://terminal.staging.blinkbtc.com${PATH}`, SPOOFED)
    expect(res._status).toBe(200)
  })

  it("uses APP_ORIGIN at runtime, ahead of NEXT_PUBLIC_BASE_URL", async () => {
    env.APP_ORIGIN = "https://pos.example.org/"
    env.NEXT_PUBLIC_BASE_URL = "https://build.example.org"
    expect((await login(`https://pos.example.org${PATH}`, SPOOFED))._status).toBe(200)
    expect((await login(`https://build.example.org${PATH}`, SPOOFED))._status).toBe(401)
    expect((await login(`https://terminal.blinkbtc.com${PATH}`, SPOOFED))._status).toBe(
      401,
    )
  })

  it("accepts a u URL on a production pay host", async () => {
    for (const origin of ["https://pay.blink.sv", "https://pay.bbw.sv"]) {
      expect((await login(`${origin}${PATH}`, SPOOFED))._status).toBe(200)
    }
  })

  it("accepts a u URL on a staging pay host when BLINK_ENVIRONMENT=staging", async () => {
    env.BLINK_ENVIRONMENT = "staging"
    const res = await login(`https://pay.staging.blink.sv${PATH}`, SPOOFED)
    expect(res._status).toBe(200)
    expect((await login(`https://pay.blink.sv${PATH}`, SPOOFED))._status).toBe(401)
  })

  it("SECURITY: rejects a pay host's u URL with another path", async () => {
    const res = await login("https://pay.blink.sv/api/other", SPOOFED)
    expect(res._status).toBe(401)
    expect(res._json.details).toMatch(/URL mismatch/)
  })

  it("SECURITY: rejects pay hosts when APP_ORIGIN is set", async () => {
    env.APP_ORIGIN = "https://pos.example.org"
    expect((await login(`https://pay.blink.sv${PATH}`, SPOOFED))._status).toBe(401)
  })

  it("accepts a loopback origin under next dev only", async () => {
    const url = `http://localhost:3000${PATH}`
    expect((await login(url, { host: "localhost:3000" }))._status).toBe(401)

    env.NODE_ENV = "development"
    expect((await login(url, { host: "localhost:3000" }))._status).toBe(200)
  })
})
