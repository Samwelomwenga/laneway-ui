import type { Session } from "@/types/api/auth"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SessionsList } from "@/app/(protected)/settings/sessions-list"
import { ApiError, NetworkError } from "@/lib/api/errors"
import { endSession, listSessions, signOutEverywhere } from "@/lib/api/sessions"

vi.mock("@/lib/api/sessions")

const router = {
  replace: vi.fn(),
}

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

const thisDevice: Session = {
  id: "s-this",
  createdAt: "2026-11-01T10:00:00Z",
  lastUsedAt: "2026-12-01T09:00:00Z",
  expiresAt: "2026-12-01T10:00:00Z",
  userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
  current: true,
}

const phone: Session = {
  ...thisDevice,
  id: "s-phone",
  userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  current: false,
}

function renderList() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <SessionsList timeZone="UTC" />
    </QueryClientProvider>,
  )
  return queryClient
}

beforeEach(() => {
  vi.stubGlobal("BroadcastChannel", class {
    postMessage() {}
    addEventListener() {}
    removeEventListener() {}
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe("sessionsList reading", () => {
  it("shows a loading status while the list loads", () => {
    vi.mocked(listSessions).mockReturnValue(new Promise(() => {}))

    renderList()

    expect(screen.getByRole("status").textContent).toBe("Loading your sessions…")
  })

  it("shows the error with a retry that loads the list", async () => {
    vi.mocked(listSessions)
      .mockRejectedValueOnce(new NetworkError(new TypeError("x")))
      .mockResolvedValueOnce([thisDevice, phone])

    renderList()

    expect((await screen.findByRole("alert")).textContent).toContain("Couldn't reach Laneway.")
    await userEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("region", { name: "This device" })).toBeDefined()
  })

  it("lists this device apart from the others", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice, phone])

    renderList()

    const current = await screen.findByRole("region", { name: "This device" })
    expect(current.textContent).toContain("Firefox on Linux")
    expect(within(screen.getByRole("table")).getByText("Safari on iOS")).toBeDefined()
  })
})

describe("sessionsList ending another device", () => {
  it("shows the row as ending, then removes it", async () => {
    vi.mocked(listSessions).mockResolvedValueOnce([thisDevice, phone]).mockResolvedValue([thisDevice])
    let finish: () => void = () => {}
    vi.mocked(endSession).mockReturnValue(new Promise((resolve) => {
      finish = resolve
    }))

    renderList()
    await userEvent.click(await screen.findByRole("button", { name: "End session" }))

    expect(screen.getByRole("button", { name: "Ending…" })).toBeDefined()
    expect(endSession).toHaveBeenCalledWith("s-phone")
    finish()
    expect(await screen.findByText("No other devices are signed in.")).toBeDefined()
  })

  it("shows the error copy when ending fails", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice, phone])
    vi.mocked(endSession).mockRejectedValue(new ApiError({
      status: 503,
      message: "Down",
      errors: [],
      traceId: null,
      retryAfterSeconds: null,
    }))

    renderList()
    await userEvent.click(await screen.findByRole("button", { name: "End session" }))

    expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong. Try again.")
    expect(screen.getByText("Safari on iOS")).toBeDefined()
  })
})

describe("sessionsList leaving this session", () => {
  it("signs this device out and goes to the signed-out page", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice, phone])
    vi.mocked(endSession).mockResolvedValue()
    sessionStorage.setItem("lnw:kicked", "ended")
    localStorage.setItem("laneway:last-workspace", "workspace-1")

    renderList()
    await userEvent.click(await screen.findByRole("button", { name: "Sign out" }))

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/signed-out"))
    expect(endSession).toHaveBeenCalledWith("s-this")
    expect(sessionStorage.getItem("lnw:kicked")).toBeNull()
    expect(localStorage.getItem("laneway:last-workspace")).toBeNull()
  })

  it("counts a 401 from sign out everywhere as signed out, and clears this browser", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice])
    localStorage.setItem("laneway:copy-jobs-seen", "job-1")
    vi.mocked(signOutEverywhere).mockRejectedValue(new ApiError({
      status: 401,
      message: "No",
      errors: [],
      traceId: null,
      retryAfterSeconds: null,
    }))

    renderList()
    await userEvent.click(await screen.findByRole("button", { name: "Sign out everywhere" }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.click(within(dialog).getByRole("button", { name: "Sign out everywhere" }))

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/signed-out"))
    expect(localStorage.getItem("laneway:copy-jobs-seen")).toBeNull()
  })

  it("keeps the dialog open with the error when sign out everywhere fails", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice])
    vi.mocked(signOutEverywhere).mockRejectedValue(new NetworkError(new TypeError("x")))

    renderList()
    await userEvent.click(await screen.findByRole("button", { name: "Sign out everywhere" }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.click(within(dialog).getByRole("button", { name: "Sign out everywhere" }))

    expect((await within(dialog).findByRole("alert")).textContent).toContain("Couldn't reach Laneway.")
    expect(router.replace).not.toHaveBeenCalled()
  })
})
