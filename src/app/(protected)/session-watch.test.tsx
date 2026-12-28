import { cleanup } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SessionWatch } from "@/app/(protected)/session-watch"
import { readLostChanges } from "@/lib/auth/lost-changes"
import { registerUnsaved } from "@/lib/auth/unsaved"
import { hearFromAnotherTab, postedAuthMessages, renderWithQueries, stubBroadcastChannel } from "@/test/render"
import { memoryStorage } from "@/test/storage"

const router = vi.hoisted(() => ({
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage())
  vi.stubGlobal("sessionStorage", memoryStorage())
  stubBroadcastChannel()
})

afterEach(() => {
  cleanup()
  postedAuthMessages.length = 0
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe("sessionWatch", () => {
  it("forgets the pending sign-up, the invited address and the kicked notice once a signed-in page loads, however the session started", () => {
    sessionStorage.setItem("lnw:pending-signup", "sam@laneway.test")
    sessionStorage.setItem("lnw:invited-email", "sam@laneway.test")
    sessionStorage.setItem("lnw:kicked", "ended")

    renderWithQueries(<SessionWatch />)

    expect(sessionStorage.getItem("lnw:pending-signup")).toBeNull()
    expect(sessionStorage.getItem("lnw:invited-email")).toBeNull()
    expect(sessionStorage.getItem("lnw:kicked")).toBeNull()
  })

  it("tells other tabs once about a session that started at Google", () => {
    sessionStorage.setItem("lnw:google-started", "1")

    renderWithQueries(<SessionWatch />)
    cleanup()
    renderWithQueries(<SessionWatch />)

    expect(postedAuthMessages).toEqual([
      { type: "signed-in" },
    ])
  })

  it("tells other tabs nothing when a signed-in page loads without a trip to Google", () => {
    renderWithQueries(<SessionWatch />)

    expect(postedAuthMessages).toEqual([])
  })

  it("clears this browser on a sign-out from another tab, then keeps the notice and the user's unsaved changes", () => {
    localStorage.setItem("laneway:last-workspace", "workspace-1")
    const forget = registerUnsaved("Rename Review to Done")
    const queryClient = renderWithQueries(<SessionWatch />)
    queryClient.setQueryData(["profile", "me"], { id: "sam-id" })

    hearFromAnotherTab({ type: "signed-out", reason: "ended" })
    forget()

    expect(localStorage.getItem("laneway:last-workspace")).toBeNull()
    expect(sessionStorage.getItem("lnw:kicked")).toBe("ended")
    expect(readLostChanges("sam-id")).toEqual(["Rename Review to Done"])
    expect(router.replace).toHaveBeenCalledOnce()
  })
})
