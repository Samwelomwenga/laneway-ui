import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { forgetLostChanges, readLostChanges, recordLostChanges } from "@/lib/auth/lost-changes"
import { memoryStorage } from "@/test/storage"

const router = {
  replace: vi.fn<(href: string) => void>(),
}

beforeEach(() => {
  vi.stubGlobal("sessionStorage", memoryStorage())
  vi.useFakeTimers({
    now: new Date("2026-11-27T12:00:00Z"),
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  router.replace.mockReset()
})

describe("recordLostChanges", () => {
  it("sends the tab to sign-in with returnTo", () => {
    recordLostChanges(["Add \"Check the sign-in copy\" to Review"], "/boards/7?card=3", router)

    expect(router.replace).toHaveBeenCalledWith("/sign-in?returnTo=%2Fboards%2F7%3Fcard%3D3")
  })

  it("appends to the list across several writes", () => {
    recordLostChanges(["Add \"Check the sign-in copy\" to Review"], "/", router)
    vi.advanceTimersByTime(1_000)
    recordLostChanges(["Rename Review to Done", "Archive Backlog"], "/", router)

    expect(readLostChanges()).toEqual([
      "Add \"Check the sign-in copy\" to Review",
      "Rename Review to Done",
      "Archive Backlog",
    ])
  })
})

describe("readLostChanges", () => {
  it("keeps the list until it's forgotten, so a render that React throws away loses nothing", () => {
    recordLostChanges(["Rename Review to Done"], "/", router)

    expect(readLostChanges()).toEqual(["Rename Review to Done"])
    expect(readLostChanges()).toEqual(["Rename Review to Done"])
    forgetLostChanges()
    expect(readLostChanges()).toEqual([])
  })

  it("drops entries older than 10 minutes", () => {
    recordLostChanges(["Rename Review to Done"], "/", router)
    vi.advanceTimersByTime(10 * 60_000 + 1)
    recordLostChanges(["Archive Backlog"], "/", router)
    vi.advanceTimersByTime(10 * 60_000)

    expect(readLostChanges()).toEqual(["Archive Backlog"])
  })

  it("returns nothing when the stored list is not valid JSON", () => {
    sessionStorage.setItem("lnw:lost-changes", "{not json")

    expect(readLostChanges()).toEqual([])
  })
})
