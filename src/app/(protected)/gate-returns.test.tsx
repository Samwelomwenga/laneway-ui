import type { TermsNotAccepted } from "@/types/api/terms"
import type { Profile } from "@/types/api/user"
import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { DeletionGate } from "@/app/(protected)/deletion-gate"
import RootPage from "@/app/(protected)/page"
import { TermsGate } from "@/app/(protected)/terms-gate"
import { SidebarProvider } from "@/components/ui/sidebar"
import { Toaster } from "@/components/ui/toast"
import { openTermsGate } from "@/lib/auth/terms-gate"
import { TERMS_VERSION } from "@/lib/legal/versions"
import { ada, adaWithGoogleOnly } from "@/test/profile"
import { renderWithQueries, stubBroadcastChannel } from "@/test/render"

const CONFIRMED_LINE = "Confirmed with Google. Finish within 5 minutes."

const { redirect, router } = vi.hoisted(() => ({
  redirect: vi.fn(),
  router: {
    replace: vi.fn(),
  },
}))

vi.mock("next/navigation", () => ({
  redirect,
  usePathname: () => "/",
  useRouter: () => router,
}))

type Gate = "deletion" | "terms" | "none"

const refusal: TermsNotAccepted = { termsVersion: TERMS_VERSION, acceptedTermsVersion: "2026-12-01" }

const openPage = vi.fn<(url: string | URL) => void>()

function reply(status: number, data: unknown, code?: string): Response {
  return Response.json({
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

function workspacesReply(gate: Gate): Response {
  if (gate === "deletion") {
    return reply(403, null, "pendingDeletion")
  }
  return gate === "terms"
    ? reply(403, refusal, "termsNotAccepted")
    : Response.json({
        data: [],
        pagination: {
          pageNumber: 1,
          pageSize: 20,
          totalCount: 0,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      })
}

function stubApi(profile: Profile, gate: Gate) {
  const replies: Record<string, () => Response> = {
    "GET /api/v1/profile": () => reply(200, profile),
    "GET /api/v1/workspaces": () => workspacesReply(gate),
    "GET /api/v1/data-export": () => reply(200, { lastCompletedAt: null, startsLeft: 5, nextStartAt: null }),
    "GET /api/v1/auth/deletion-preview": () => reply(200, {
      email: profile.email,
      deletionDate: "2027-01-09T09:00:00Z",
      soleMemberWorkspaces: [],
      soleAdminWorkspaces: [],
      soleAdminBoards: [],
    }),
    "POST /api/v1/auth/google/confirm": () => reply(200, { url: "https://accounts.google.com/" }),
  }
  const sent = vi.fn<typeof fetch>(async (url, init) => {
    const answer = replies[`${init?.method} ${String(url).split("?")[0]}`]
    if (answer === undefined) {
      throw new Error(`no reply for ${init?.method} ${String(url)}`)
    }
    return answer()
  })
  vi.stubGlobal("fetch", sent)
  return sent
}

function landOnRoot(searchParams: string) {
  renderWithQueries(
    <Toaster>
      <NuqsTestingAdapter searchParams={searchParams} hasMemory>
        <DeletionGate>
          <TermsGate>
            <SidebarProvider><RootPage /></SidebarProvider>
          </TermsGate>
        </DeletionGate>
      </NuqsTestingAdapter>
    </Toaster>,
  )
}

async function askFromAcceptScreen(open: "Download your data" | "Leave Laneway") {
  landOnRoot("")
  await userEvent.click(await screen.findByRole("button", { name: open }))
  const form = within(await screen.findByRole("region", { name: open }))
  await userEvent.click(await form.findByRole("button", { name: "Confirm with Google" }))
  await vi.waitFor(() => expect(openPage).toHaveBeenCalledOnce())
  cleanup()
  openTermsGate()
  redirect.mockClear()
}

beforeEach(() => {
  localStorage.setItem("laneway:last-workspace", "design-id")
  vi.spyOn(location, "assign").mockImplementation(openPage)
  stubBroadcastChannel()
})

afterEach(() => {
  cleanup()
  openTermsGate()
  localStorage.clear()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe("the pending deletion screen", () => {
  it("opens the download back from Google, instead of losing the answer to the last workspace", async () => {
    stubApi({ ...adaWithGoogleOnly, deletionDate: "2027-01-09T09:00:00Z" }, "deletion")

    landOnRoot("?googleConfirmed=1")

    const download = within(await screen.findByRole("region", { name: "Download your data" }))
    expect(download.getByText(CONFIRMED_LINE)).toBeTruthy()
    expect(redirect).not.toHaveBeenCalled()
  })
})

describe("the accept screen", () => {
  it("keeps a Google error for its own forms", async () => {
    stubApi(adaWithGoogleOnly, "terms")

    landOnRoot("?googleError=failed")

    await screen.findByRole("button", { name: "Download your data" })
    expect(router.replace).not.toHaveBeenCalled()
    expect(screen.queryByText("That didn't work with Google, so nothing changed. Try again.")).toBeNull()
  })

  it("opens the download back from Google, and leaves the form that leaves closed", async () => {
    const sent = stubApi(adaWithGoogleOnly, "terms")
    await askFromAcceptScreen("Download your data")
    expect(sent.mock.calls.find(([url]) => url === "/api/v1/auth/google/confirm")?.[1]?.body).toBe(`{"returnTo":"AcceptTerms"}`)

    landOnRoot("?googleConfirmed=1")

    const download = within(await screen.findByRole("region", { name: "Download your data" }))
    expect(download.getByText(CONFIRMED_LINE)).toBeTruthy()
    expect(screen.queryByRole("region", { name: "Leave Laneway" })).toBeNull()
    expect(redirect).not.toHaveBeenCalled()
  })

  it("opens the form that leaves back from Google, and leaves the download closed", async () => {
    stubApi(adaWithGoogleOnly, "terms")
    await askFromAcceptScreen("Leave Laneway")

    landOnRoot("?googleConfirmed=1")

    const leaving = within(await screen.findByRole("region", { name: "Leave Laneway" }))
    const line = await leaving.findByText(CONFIRMED_LINE)
    expect(document.activeElement).toBe(line)
    expect(screen.queryByRole("region", { name: "Download your data" })).toBeNull()
    await userEvent.click(screen.getByRole("button", { name: "Leave Laneway", expanded: true }))
    expect(screen.queryByRole("region", { name: "Leave Laneway" })).toBeNull()
  })
})

describe("the home page", () => {
  it("goes to the last workspace at once without an answer from Google", () => {
    stubApi(ada, "none")

    landOnRoot("")

    expect(redirect).toHaveBeenCalledWith("/w/design-id")
  })

  it.each([
    ["failed", "That didn't work with Google, so nothing changed. Try again."],
    ["cancelled", "You didn't finish with Google, so nothing changed."],
    ["tooManyRequests", "Too many tries with Google. Wait a minute, then try again."],
  ])("says what a Google %s error means, then goes to the last workspace", async (googleError, copy) => {
    stubApi(ada, "none")

    landOnRoot(`?googleError=${googleError}`)

    expect(await screen.findByText(copy)).toBeTruthy()
    expect(router.replace).toHaveBeenCalledExactlyOnceWith("/w/design-id")
  })

  it("holds an answer from Google until laneway-api shows that no gate is closed", async () => {
    stubApi(ada, "none")

    landOnRoot("?googleConfirmed=1")
    expect(redirect).not.toHaveBeenCalled()

    await vi.waitFor(() => expect(redirect).toHaveBeenCalledWith("/w/design-id"))
  })
})
