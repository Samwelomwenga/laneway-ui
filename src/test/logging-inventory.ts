import { readFileSync } from "node:fs"
import path from "node:path"

export type ShippedLog = { scope: string, event: string | undefined, keys: string[] }

export type ShippedCounter = { name: string, tags: Record<string, unknown> }

export type Shipped = {
  logs?: ShippedLog[]
  counters?: ShippedCounter[]
  browserPaths?: string[]
}

type Section = { name: string, lines: string[] }

const INVENTORY_PATH = path.join(import.meta.dirname, "../../docs/security/logging-inventory.md")

function backticked(text: string): string[] {
  return [
    ...text.matchAll(/`([^`]+)`/g),
  ].map(match => match[1] ?? "")
}

function sections(markdown: string): Section[] {
  const found: Section[] = []
  for (const line of markdown.split("\n")) {
    if (line.startsWith("## ")) {
      found.push({
        name: line.slice(3).trim(),
        lines: [],
      })
    }
    else {
      found.at(-1)?.lines.push(line)
    }
  }
  return found
}

function cells(row: string): string[] {
  return row.split("|").slice(1, -1).map(cell => cell.trim())
}

function tables(lines: string[]): string[][][] {
  const found: string[][][] = []
  let current: string[][] | undefined
  for (const line of lines) {
    if (line.startsWith("|")) {
      if (current === undefined) {
        current = []
        found.push(current)
      }
      if (!/^\|[\s|:-]+\|$/.test(line)) {
        current.push(cells(line))
      }
    }
    else {
      current = undefined
    }
  }
  return found
}

function tagValues(tags: string): Map<string, Set<string>> {
  const byTag = new Map<string, Set<string>>()
  for (const part of tags.split(/\.\s+/)) {
    const [tag, ...values] = backticked(part)
    if (tag !== undefined) {
      byTag.set(tag, new Set(values))
    }
  }
  return byTag
}

/** Reads `docs/security/logging-inventory.md` the way laneway-api's `LoggingInventory` reads its own. */
export class LoggingInventory {
  private readonly events = new Map<string, Set<string>>()
  private readonly everyEntry = new Set<string>()
  private readonly counters = new Map<string, Map<string, Set<string>>>()
  private readonly browserFields = new Set<string>()

  static documented(): LoggingInventory {
    return LoggingInventory.parse(readFileSync(INVENTORY_PATH, "utf8"))
  }

  static parse(markdown: string): LoggingInventory {
    const inventory = new LoggingInventory()
    for (const section of sections(markdown)) {
      inventory.read(section)
    }
    return inventory
  }

  private read(section: Section): void {
    const prose = section.lines.filter(line => !line.startsWith("|")).join("\n")
    const scope = /under the `([^`]+)` scope/.exec(prose)?.[1]

    for (const [header = [], ...rows] of tables(section.lines)) {
      switch (header.join(" | ")) {
        case "Event | Level | Fields":
          this.readEvents(section, scope, rows)
          break
        case "Field | Carries":
          rows.forEach(([field = ""]) => backticked(field).forEach(name => this.everyEntry.add(name)))
          break
        case "Counter | Tags":
          rows.forEach(([counter = "", tags = ""]) => this.counters.set(backticked(counter)[0] ?? "", tagValues(tags)))
          break
        case "Field | Kept as":
          rows.forEach(([field = ""]) => backticked(field).forEach(name => this.browserFields.add(name)))
          break
        default:
          throw new Error(`${section.name} has a table this check can't read: ${header.join(" | ")}`)
      }
    }
  }

  private readEvents(section: Section, scope: string | undefined, rows: string[][]): void {
    if (scope === undefined) {
      throw new Error(`${section.name} has an event table but no "under the \`X\` scope" line`)
    }
    for (const [event = "", , fields = ""] of rows) {
      this.events.set(`${scope} ${backticked(event)[0]}`, new Set(backticked(fields)))
    }
  }

  violations({ logs = [], counters = [], browserPaths = [] }: Shipped): string[] {
    const found: string[] = []
    for (const log of logs) {
      const fields = this.events.get(`${log.scope} ${log.event}`)
      if (fields === undefined) {
        found.push(`${log.scope} ${log.event ?? "(no event name)"} has no row in the inventory.`)
        continue
      }
      for (const key of log.keys.filter(key => !fields.has(key) && !this.everyEntry.has(key))) {
        found.push(`${log.scope} ${log.event} ships \`${key}\`, which its row doesn't list.`)
      }
    }
    for (const counter of counters) {
      const tags = this.counters.get(counter.name)
      if (tags === undefined) {
        found.push(`${counter.name} has no row in a counter table.`)
        continue
      }
      for (const [tag, value] of Object.entries(counter.tags)) {
        const values = tags.get(tag)
        if (values === undefined) {
          found.push(`${counter.name} ships tag \`${tag}\`, which its row doesn't list.`)
        }
        else if (!values.has(String(value))) {
          found.push(`${counter.name} ships \`${tag}\` value \`${String(value)}\`, which its row doesn't list.`)
        }
      }
    }
    for (const field of browserPaths.filter(field => !this.browserFields.has(field))) {
      found.push(`The report route forwards \`${field}\`, which the browser table doesn't list.`)
    }
    return [
      ...new Set(found),
    ]
  }
}
