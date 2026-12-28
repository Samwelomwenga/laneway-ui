import { faro } from "@grafana/faro-web-sdk"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { endBrowserSession } from "@/lib/auth/browser-state"
import { memoryStorage } from "@/test/storage"

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage())
  vi.stubGlobal("sessionStorage", memoryStorage())
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("endBrowserSession", () => {
  it("removes the last workspace, the seen copies, the pending sign-up and invited emails, the form that asked for Google, and a sign-in started there", () => {
    localStorage.setItem("laneway:last-workspace", "workspace-1")
    localStorage.setItem("laneway:copy-jobs-seen", "job-1 job-2")
    sessionStorage.setItem("lnw:pending-signup", "sam@laneway.test")
    sessionStorage.setItem("lnw:invited-email", "sam@laneway.test")
    sessionStorage.setItem("lnw:google-confirm-for", "leave")
    sessionStorage.setItem("lnw:google-started", "1")

    endBrowserSession(null)

    expect(localStorage.getItem("laneway:last-workspace")).toBeNull()
    expect(localStorage.getItem("laneway:copy-jobs-seen")).toBeNull()
    expect(sessionStorage.getItem("lnw:pending-signup")).toBeNull()
    expect(sessionStorage.getItem("lnw:invited-email")).toBeNull()
    expect(sessionStorage.getItem("lnw:google-confirm-for")).toBeNull()
    expect(sessionStorage.getItem("lnw:google-started")).toBeNull()
  })

  it("keeps the refresh time and the lost changes, which the next sign-in needs", () => {
    localStorage.setItem("lnw:refreshed-at", "1764244800000")
    sessionStorage.setItem("lnw:lost-changes", "{\"ownerId\":\"sam-id\",\"changes\":[]}")

    endBrowserSession("ended")

    expect(localStorage.getItem("lnw:refreshed-at")).toBe("1764244800000")
    expect(sessionStorage.getItem("lnw:lost-changes")).not.toBeNull()
  })

  it("writes the kick after clearing, so the sign-in notice can explain it", () => {
    localStorage.setItem("laneway:last-workspace", "workspace-1")

    endBrowserSession("ended")

    expect(localStorage.getItem("laneway:last-workspace")).toBeNull()
    expect(sessionStorage.getItem("lnw:kicked")).toBe("ended")
  })

  it("keeps an ended kick when a later refresh only finds the cookie gone", () => {
    endBrowserSession("ended")
    endBrowserSession("signed-out")

    expect(sessionStorage.getItem("lnw:kicked")).toBe("ended")
  })

  it("forgets an old kick when this tab ended the session itself", () => {
    sessionStorage.setItem("lnw:kicked", "ended")

    endBrowserSession(null)

    expect(sessionStorage.getItem("lnw:kicked")).toBeNull()
  })

  it("starts a new Faro session, so one session id never spans two people", () => {
    const resetSession = vi.spyOn(faro.api, "resetSession")

    endBrowserSession(null)

    expect(resetSession).toHaveBeenCalledOnce()
  })
})
