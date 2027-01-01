// Origins Nostr sign-in events may name: from configuration, never request headers (loopback allowed under next dev)

import type { NextApiRequest } from "next"

import { getAuthOrigin, getAuthOrigins } from "../config/api"

const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"])

/** Returns the http(s) origin of `value`, or null when it is not an http(s) URL. */
export function normalizeOrigin(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" && url.protocol !== "http:") return null
    return url.origin
  } catch {
    return null
  }
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function devLoopbackOrigin(req: NextApiRequest): string | null {
  const protocol = firstHeader(req.headers["x-forwarded-proto"]) || "http"
  const host = firstHeader(req.headers["x-forwarded-host"]) || req.headers.host
  if (!host) return null
  const origin = normalizeOrigin(`${protocol}://${host}`)
  if (!origin) return null
  return LOOPBACK_HOSTNAMES.has(new URL(origin).hostname) ? origin : null
}

/** Origin sign-in events for this request must carry (NIP-42 relay, NIP-98 `u`). */
export function getExpectedOrigin(req: NextApiRequest): string {
  if (process.env.NODE_ENV === "development") {
    const devOrigin = devLoopbackOrigin(req)
    if (devOrigin) return devOrigin
  }
  return getAuthOrigin()
}

/** Every origin sign-in events for this request may carry; `getExpectedOrigin()` first. */
export function getAllowedOrigins(req: NextApiRequest): string[] {
  const expected = getExpectedOrigin(req)
  return [expected, ...getAuthOrigins().filter((origin) => origin !== expected)]
}
