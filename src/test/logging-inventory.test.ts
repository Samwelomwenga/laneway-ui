import { describe, expect, it } from "vitest"
import { LoggingInventory } from "@/test/logging-inventory"

const MARKDOWN = `# Logging inventory

## Fields on every entry

| Field | Carries |
|---|---|
| \`exception.type\` | the name |

## Server events

Logs under the \`Laneway.Ui.Server\` scope.

| Event | Level | Fields |
|---|---|---|
| \`RequestFailed\` | Error | the exception, \`digest\`, \`method\` |

## Counters

| Counter | Tags |
|---|---|
| \`dropped\` | \`reason\`: \`ip_limit\` or \`too_large\` |

## Browser reports

| Field | Kept as |
|---|---|
| \`meta.page.url\` | the pattern |
| \`exceptions[].value\` | the message |
`

const inventory = LoggingInventory.parse(MARKDOWN)

describe("the allowlist check", () => {
  it("passes what the tables list", () => {
    expect(inventory.violations({
      logs: [
        {
          scope: "Laneway.Ui.Server",
          event: "RequestFailed",
          keys: ["digest", "exception.type"],
        },
      ],
      counters: [
        {
          name: "dropped",
          tags: { reason: "too_large" },
        },
      ],
      browserPaths: ["meta.page.url", "exceptions[].value"],
    })).toEqual([])
  })

  it("names an unlisted event, field, counter, tag, tag value, and browser field", () => {
    expect(inventory.violations({
      logs: [
        { scope: "Laneway.Ui.Server", event: "Leaked", keys: [] },
        {
          scope: "Laneway.Ui.Server",
          event: "RequestFailed",
          keys: ["path"],
        },
      ],
      counters: [
        { name: "other", tags: {} },
        {
          name: "dropped",
          tags: { ip: "planted-ip" },
        },
        {
          name: "dropped",
          tags: { reason: "bored" },
        },
      ],
      browserPaths: ["meta.browser.userAgent"],
    })).toEqual([
      "Laneway.Ui.Server Leaked has no row in the inventory.",
      "Laneway.Ui.Server RequestFailed ships `path`, which its row doesn't list.",
      "other has no row in a counter table.",
      "dropped ships tag `ip`, which its row doesn't list.",
      "dropped ships `reason` value `bored`, which its row doesn't list.",
      "The report route forwards `meta.browser.userAgent`, which the browser table doesn't list.",
    ])
  })

  it("fails on an event table with no scope line", () => {
    expect(() => LoggingInventory.parse("## Server events\n\n| Event | Level | Fields |\n|---|---|---|\n| `A` | Error | |\n"))
      .toThrow("Server events")
  })

  it("reads the real inventory", () => {
    expect(() => LoggingInventory.documented()).not.toThrow()
  })
})
