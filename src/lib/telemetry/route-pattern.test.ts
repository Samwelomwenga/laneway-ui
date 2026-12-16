import { readdirSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { routePattern } from "@/lib/telemetry/route-pattern"

const APP_DIR = path.join(import.meta.dirname, "../../app")

function appRoutes(): string[] {
  return readdirSync(APP_DIR, { recursive: true, encoding: "utf8" })
    .filter(file => /(?:^|\/)(?:page\.tsx|route\.ts)$/.test(file))
    .map((file) => {
      const segments = path.dirname(file).split(path.sep).filter(segment => segment !== "." && !segment.startsWith("("))
      return `/${segments.join("/")}`
    })
}

function examplePath(pattern: string): string {
  return pattern.replaceAll(/\[\w+\]/g, "0b7c2f4e-9d1a-4c55-8e0f-3a2b1c4d5e6f")
}

describe("routePattern", () => {
  it.each(appRoutes())("maps a path under %s back to that pattern", (pattern) => {
    expect(routePattern(examplePath(pattern))).toBe(pattern)
  })

  it.each([
    ["/w/w1/b/b2/c/c3", "/w/[workspaceId]/b/[boardId]/c/[cardId]"],
    ["/w/w1/settings", "/w/[workspaceId]/settings"],
    ["/w/w1/", "/w/[workspaceId]"],
    ["/w/w%20a", "/w/[workspaceId]"],
  ])("maps %s to %s", (pathname, pattern) => {
    expect(routePattern(pathname)).toBe(pattern)
  })

  it.each([
    "/nope",
    "/w",
    "/w/w1/b",
    "/w/w1/b/b2/c/c3/extra",
    "/settings/email/me@example.com",
    "",
    "w/w1",
  ])("calls %s unmatched", (pathname) => {
    expect(routePattern(pathname)).toBe("unmatched")
  })
})
