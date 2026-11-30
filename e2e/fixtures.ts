import { randomInt } from "node:crypto"
import { test as base, expect } from "@playwright/test"

const SERVER_CALL_IP_HEADER = "cf-connecting-ip"

const REWRITE_IP_HEADER = "x-forwarded-for"

type Fixtures = {
  /** The address the API counts this test's rate limits by. */
  clientIp: string
}

export const test = base.extend<Fixtures>({
  extraHTTPHeaders: async ({ extraHTTPHeaders }, provide) => {
    const clientIp = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`
    await provide({
      ...extraHTTPHeaders,
      [SERVER_CALL_IP_HEADER]: clientIp,
      [REWRITE_IP_HEADER]: clientIp,
    })
  },

  clientIp: async ({ extraHTTPHeaders }, provide) => {
    const clientIp = extraHTTPHeaders?.[SERVER_CALL_IP_HEADER]
    if (clientIp === undefined) {
      throw new Error(`extraHTTPHeaders has no ${SERVER_CALL_IP_HEADER}`)
    }
    await provide(clientIp)
  },

  context: async ({ context }, provide) => {
    const violations: string[] = []
    context.on("console", (message) => {
      if (message.type() === "error" && message.text().includes("Content Security Policy")) {
        violations.push(message.text())
      }
    })
    await provide(context)
    expect(violations, "the page broke the Content-Security-Policy").toEqual([])
  },
})

export { expect }
