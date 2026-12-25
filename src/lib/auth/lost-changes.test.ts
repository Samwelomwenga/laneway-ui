import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { forgetLostChanges, lostChangesNotice, readLostChanges, recordLostChanges } from "@/lib/auth/lost-changes"
import { memoryStorage } from "@/test/storage"

const SAM = "sam-id"
const ALEX = "alex-id"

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
    recordLostChanges(SAM, ["Add \"Check the sign-in copy\" to Review"], "/boards/7?card=3", router)

    expect(router.replace).toHaveBeenCalledWith("/sign-in?returnTo=%2Fboards%2F7%3Fcard%3D3")
  })

  it("appends to the list across several writes", () => {
    recordLostChanges(SAM, ["Add \"Check the sign-in copy\" to Review"], "/", router)
    vi.advanceTimersByTime(1_000)
    recordLostChanges(SAM, ["Rename Review to Done", "Archive Backlog"], "/", router)

    expect(readLostChanges(SAM)).toEqual([
      "Add \"Check the sign-in copy\" to Review",
      "Rename Review to Done",
      "Archive Backlog",
    ])
  })

  it("replaces another user's list instead of appending to it", () => {
    recordLostChanges(SAM, ["Rename Review to Done"], "/", router)
    recordLostChanges(ALEX, ["Archive Backlog"], "/", router)

    expect(readLostChanges(SAM)).toEqual([])
    expect(readLostChanges(ALEX)).toEqual(["Archive Backlog"])
  })

  it("stores nothing when it doesn't know whose changes they were", () => {
    recordLostChanges(undefined, ["Rename Review to Done"], "/", router)

    expect(sessionStorage.getItem("lnw:lost-changes")).toBeNull()
    expect(router.replace).toHaveBeenCalledWith("/sign-in?returnTo=%2F")
  })
})

describe("readLostChanges", () => {
  it("keeps the list until it's forgotten", () => {
    recordLostChanges(SAM, ["Rename Review to Done"], "/", router)

    expect(readLostChanges(SAM)).toEqual(["Rename Review to Done"])
    expect(readLostChanges(SAM)).toEqual(["Rename Review to Done"])
    forgetLostChanges()
    expect(readLostChanges(SAM)).toEqual([])
  })

  it("shows nothing to a user who doesn't own the list", () => {
    recordLostChanges(SAM, ["Rename Review to Done"], "/", router)

    expect(readLostChanges(ALEX)).toEqual([])
  })

  it("drops entries older than 10 minutes", () => {
    recordLostChanges(SAM, ["Rename Review to Done"], "/", router)
    vi.advanceTimersByTime(10 * 60_000 + 1)
    recordLostChanges(SAM, ["Archive Backlog"], "/", router)
    vi.advanceTimersByTime(10 * 60_000)

    expect(readLostChanges(SAM)).toEqual(["Archive Backlog"])
  })

  it("returns nothing when the stored list is not valid JSON", () => {
    sessionStorage.setItem("lnw:lost-changes", "{not json")

    expect(readLostChanges(SAM)).toEqual([])
  })

  it("returns nothing for a list stored without an owner", () => {
    sessionStorage.setItem("lnw:lost-changes", JSON.stringify([
      {
        description: "Rename Review",
        at: Date.now(),
      },
    ]))

    expect(readLostChanges(SAM)).toEqual([])
  })
})

describe("lostChangesNotice", () => {
  it("is null when nothing was lost", () => {
    expect(lostChangesNotice([])).toBeNull()
  })

  it("heads one lost change in the singular", () => {
    expect(lostChangesNotice(["Rename Review"])).toEqual({
      heading: "This change didn't save:",
      descriptions: ["Rename Review"],
    })
  })

  it("heads several lost changes in the plural", () => {
    expect(lostChangesNotice(["Rename Review", "Archive Done"])).toEqual({
      heading: "These changes didn't save:",
      descriptions: ["Rename Review", "Archive Done"],
    })
  })

  it("lists a change once when several writes lost the same one", () => {
    expect(lostChangesNotice(["Rename Review", "Rename Review"])?.descriptions).toEqual(["Rename Review"])
  })
})
