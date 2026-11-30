import { randomInt } from "node:crypto"
import { test as base, expect } from "@playwright/test"

export const test = base.extend({
  // The API counts rate limits per client IP, so each test gets its own. Next turns
  // CF-Connecting-IP into the X-Forwarded-For that the API reads.
  extraHTTPHeaders: async ({ extraHTTPHeaders }, provide) => {
    await provide({
      ...extraHTTPHeaders,
      "cf-connecting-ip": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`,
    })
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
