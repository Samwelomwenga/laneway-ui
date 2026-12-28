import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { Activity } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SessionWatch } from "@/app/(protected)/session-watch"
import { TermsGate } from "@/app/(protected)/terms-gate"
import { apiClient } from "@/lib/api/client"
import { closeTermsGate, openTermsGate } from "@/lib/auth/terms-gate"
import { TERMS_VERSION } from "@/lib/legal/versions"
import { renderWithQueries, stubBroadcastChannel } from "@/test/render"

const router = vi.hoisted(() => ({
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => router,
}))

const fetchMock = vi.fn<typeof fetch>()

const reload = vi.fn()

const loadPage = vi.fn()

function reply(status: number, data: unknown, code?: string): Response {
  return status === 204
    ? new Response(null, { status })
    : Response.json({
        success: status < 400,
        message: "",
        data,
        statusCode: status,
        errors: code === undefined
          ? null
          : [
              { field: null, code, message: "" },
            ],
      }, { status })
}

type Replies = Readonly<Record<string, () => Response>>

let api: Replies

let accepted: boolean

const onOldTerms: Replies = {
  "GET /api/v1/workspaces": () => accepted
    ? reply(200, "Your boards")
    : reply(403, { termsVersion: TERMS_VERSION, acceptedTermsVersion: "2026-12-01" }, "termsNotAccepted"),
  "GET /api/v1/profile": () => reply(200, { id: "sam-id" }),
  "GET /api/v1/auth/deletion-preview": () => reply(200, {
    deletionDate: "2027-01-08T09:00:00Z",
    soleMemberWorkspaces: [],
    soleAdminWorkspaces: [],
    soleAdminBoards: [],
  }),
  "POST /api/v1/terms/acceptances": () => {
    accepted = true
    return reply(204, null)
  },
  "POST /api/v1/auth/sign-out": () => reply(204, null),
  "POST /api/v1/auth/delete-user": () => reply(204, null),
}

function sentTo(call: string): unknown[] {
  return fetchMock.mock.calls
    .filter(([url, init]) => `${init?.method} ${String(url)}` === call)
    .map(([, init]) => typeof init?.body === "string"
      ? JSON.parse(init.body) as unknown
      : undefined)
}

function Boards() {
  const boards = useQuery({
    queryKey: ["boards"],
    queryFn: async () => apiClient.get<string>("/workspaces"),
  })
  return <p>{boards.data ?? "Loading"}</p>
}

async function openAppOnOldTerms(): Promise<void> {
  renderWithQueries(<NuqsTestingAdapter><TermsGate><Boards /></TermsGate></NuqsTestingAdapter>)
  await screen.findByRole("heading", { level: 1, name: "The terms changed" })
}

async function agreeAndContinue(): Promise<void> {
  await userEvent.click(screen.getByRole("checkbox", { name: "I agree to the new Terms of Service" }))
  await userEvent.click(screen.getByRole("button", { name: "Continue to Laneway" }))
}

beforeEach(() => {
  accepted = false
  api = onOldTerms
  fetchMock.mockImplementation(async (url, init) => {
    const call = `${init?.method} ${String(url)}`
    const answer = api[call]
    if (answer === undefined) {
      throw new Error(`no reply for ${call}`)
    }
    return answer()
  })
  vi.stubGlobal("fetch", fetchMock)
  vi.spyOn(location, "reload").mockImplementation(reload)
  vi.spyOn(location, "replace").mockImplementation(loadPage)
  stubBroadcastChannel()
})

afterEach(() => {
  cleanup()
  openTermsGate()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe("termsGate", () => {
  it("shows the app to a user on the current terms", async () => {
    accepted = true
    renderWithQueries(<TermsGate><Boards /></TermsGate>)

    expect(await screen.findByText("Your boards")).toBeDefined()
  })

  it("swaps the app for the accept screen when any request answers termsNotAccepted", async () => {
    await openAppOnOldTerms()

    expect(screen.queryByText("Loading")).toBeNull()
    expect(screen.getByText(/You accepted the ones from December 1, 2026\./)).toBeDefined()
  })

  it("sends the version it shows once the box is ticked, then returns to the app", async () => {
    await openAppOnOldTerms()
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Continue to Laneway" }).disabled).toBe(true)

    await agreeAndContinue()

    expect(await screen.findByText("Your boards")).toBeDefined()
    expect(sentTo("POST /api/v1/terms/acceptances")).toEqual([
      { termsVersion: TERMS_VERSION },
    ])
  })

  it("reloads for the current text when the version it showed is stale", async () => {
    api = {
      ...onOldTerms,
      "POST /api/v1/terms/acceptances": () => reply(400, null, "staleTerms"),
    }
    await openAppOnOldTerms()

    await agreeAndContinue()

    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
    expect(screen.queryByText("Something went wrong. Try again.")).toBeNull()
  })

  it("keeps the screen and says so when the acceptance fails", async () => {
    api = {
      ...onOldTerms,
      "POST /api/v1/terms/acceptances": () => reply(500, null),
    }
    await openAppOnOldTerms()

    await agreeAndContinue()

    expect(await screen.findByText("Something went wrong. Try again.")).toBeDefined()
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Continue to Laneway" }).disabled).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })

  it("asks for a reload instead of showing old terms in a tab opened before the new ones shipped", async () => {
    api = {
      ...onOldTerms,
      "GET /api/v1/workspaces": () => reply(403, { termsVersion: "2099-01-01", acceptedTermsVersion: TERMS_VERSION }, "termsNotAccepted"),
    }
    await openAppOnOldTerms()

    expect(screen.queryByRole("region", { name: "Terms of Service" })).toBeNull()
    expect(screen.queryByRole("checkbox")).toBeNull()
    expect(screen.getByRole("button", { name: "Sign out" })).toBeDefined()
    await userEvent.click(screen.getByRole("button", { name: "Reload" }))
    expect(reload).toHaveBeenCalledOnce()
  })

  it("stays closed when Next hides the signed-in layout and shows it again", async () => {
    accepted = true
    closeTermsGate({ termsVersion: TERMS_VERSION, acceptedTermsVersion: "2026-12-01" })
    const layout = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <SessionWatch />
        <TermsGate><Boards /></TermsGate>
      </Activity>
    )
    const queryClient = new QueryClient()
    const { rerender } = render(layout("visible"), {
      wrapper: ({ children }) => (
        <NuqsTestingAdapter><QueryClientProvider client={queryClient}>{children}</QueryClientProvider></NuqsTestingAdapter>
      ),
    })

    rerender(layout("hidden"))
    rerender(layout("visible"))

    expect(screen.getByRole("heading", { level: 1, name: "The terms changed" })).toBeDefined()
    expect(screen.queryByText("Your boards")).toBeNull()
  })

  it("signs out without accepting", async () => {
    await openAppOnOldTerms()

    await userEvent.click(screen.getByRole("button", { name: "Sign out" }))
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Sign out" }))

    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledWith("/signed-out"))
    expect(sentTo("POST /api/v1/terms/acceptances")).toEqual([])
  })

  it("leaves Laneway without accepting", async () => {
    await openAppOnOldTerms()

    await userEvent.click(screen.getByRole("button", { name: "Leave Laneway" }))
    const leaving = await screen.findByRole("region", { name: "Leave Laneway" })
    await userEvent.click(await within(leaving).findByRole("checkbox"))
    await userEvent.type(within(leaving).getByLabelText("Password"), "correct horse")
    await userEvent.click(within(leaving).getByRole("button", { name: "Leave Laneway" }))

    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledWith("/left"))
    expect(sentTo("POST /api/v1/auth/delete-user")).toEqual([
      { password: "correct horse" },
    ])
    expect(sentTo("POST /api/v1/terms/acceptances")).toEqual([])
  })
})
