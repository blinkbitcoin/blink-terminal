/**
 * @jest-environment node
 *
 * next.config.js redirects: pay.blink.sv's old `/<user>/transaction` history
 * links land on the home page, without catching API routes.
 */

import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match"

// eslint-disable-next-line @typescript-eslint/no-require-imports
const nextConfig = require("../../next.config.js")

type Redirect = { source: string; destination: string; permanent: boolean }

async function findRedirect(path: string): Promise<Redirect | undefined> {
  const redirects: Redirect[] = await nextConfig.redirects()
  return redirects.find((r) => getPathMatch(r.source)(path) !== false)
}

describe("next.config.js redirects", () => {
  it("sends /<user>/transaction to the home page, not permanently", async () => {
    const redirect = await findRedirect("/test/transaction")
    expect(redirect?.destination).toBe("/")
    expect(redirect?.permanent).toBe(false)
  })

  it("leaves the till, its print page and API routes alone", async () => {
    for (const path of [
      "/test",
      "/test/print",
      "/api/transaction",
      "/test/transaction/extra",
    ]) {
      expect(await findRedirect(path)).toBeUndefined()
    }
  })
})
