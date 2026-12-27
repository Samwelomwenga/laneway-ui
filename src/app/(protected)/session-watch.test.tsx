import { act, cleanup } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SessionWatch } from "@/app/(protected)/session-watch"
import { readLostChanges } from "@/lib/auth/lost-changes"
import { registerUnsaved } from "@/lib/auth/unsaved"
import { renderWithQueries } from "@/test/render"
import { memoryStorage } from "@/test/storage"

const router = vi.hoisted(() => ({
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

const listeners = new Set<(event: MessageEvent<unknown>) => void>()

function hearFromAnotherTab(data: unknown) {
  act(() => {
    for (const listener of listeners)
      listener(new MessageEvent("message", { data }))
  })
}

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage())
  vi.stubGlobal("sessionStorage", memoryStorage())
  vi.stubGlobal("BroadcastChannel", class {
    postMessage() {}
    addEventListener(_: string, listener: (event: MessageEvent<unknown>) => void) {
      listeners.add(listener)
    }

    removeEventListener(_: string, listener: (event: MessageEvent<unknown>) => void) {
      listeners.delete(listener)
    }
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe("sessionWatch", () => {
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
