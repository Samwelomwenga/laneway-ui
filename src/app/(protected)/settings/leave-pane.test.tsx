import type * as ProfileApi from "@/lib/api/profile"
import type { DeletionPreview } from "@/types/api/auth"
import type { Profile } from "@/types/api/user"
import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { LeaveSettingsPane } from "@/app/(protected)/settings/panes"
import { SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"
import { leaveLaneway, previewDeletion, startGoogleConfirmation } from "@/lib/api/auth"
import { downloadDataExport, getDataExportStatus } from "@/lib/api/data-export"
import { ExportDroppedError } from "@/lib/api/errors"
import { getProfile } from "@/lib/api/profile"
import { saveFile } from "@/lib/save-file"
import { apiError } from "@/test/api-errors"
import { ada, adaWithGoogleOnly } from "@/test/profile"
import { renderWithQueries, stubBroadcastChannel } from "@/test/render"

vi.mock("@/lib/api/auth")
vi.mock("@/lib/api/data-export")
vi.mock("@/lib/save-file")
vi.mock("@/lib/api/profile", async importOriginal => ({
  ...await importOriginal<typeof ProfileApi>(),
  getProfile: vi.fn(),
}))

const GOOGLE_URL = "https://accounts.google.com/o/oauth2/v2/auth?state=s"

const CONFIRMED_LINE = "Confirmed with Google. Finish within 5 minutes."

const nothingInTheWay: DeletionPreview = {
  email: ada.email,
  deletionDate: "2027-01-09T09:00:00Z",
  soleMemberWorkspaces: [],
  soleAdminWorkspaces: [],
  soleAdminBoards: [],
}

const openPage = vi.fn<(url: string | URL) => void>()

const loadPage = vi.fn()

async function open(profile: Profile, searchParams = "") {
  vi.mocked(getProfile).mockResolvedValue(profile)
  renderWithQueries(
    <NuqsTestingAdapter searchParams={searchParams} hasMemory>
      <SignInBlockProvider><LeaveSettingsPane /></SignInBlockProvider>
    </NuqsTestingAdapter>,
  )
  await screen.findByRole("heading", { level: 2, name: "Leave Laneway" })
}

async function comeBackFor(form: "leave" | "export", searchParams: string) {
  vi.mocked(startGoogleConfirmation).mockResolvedValue({ url: GOOGLE_URL })
  await open(adaWithGoogleOnly)
  if (form === "export") {
    await press("Download your data first")
    await userEvent.click(download().getByRole("button", { name: "Confirm with Google" }))
  }
  else {
    await press("Confirm with Google")
  }
  await vi.waitFor(() => expect(openPage).toHaveBeenCalledExactlyOnceWith(GOOGLE_URL))
  expect(startGoogleConfirmation).toHaveBeenCalledWith("Leave")
  cleanup()
  await open(adaWithGoogleOnly, searchParams)
}

async function press(name: string) {
  await userEvent.click(screen.getByRole("button", { name }))
}

function download() {
  return within(screen.getByRole("region", { name: "Download your data" }))
}

beforeEach(() => {
  stubBroadcastChannel()
  vi.mocked(previewDeletion).mockResolvedValue(nothingInTheWay)
  vi.mocked(getDataExportStatus).mockResolvedValue({ lastCompletedAt: null, startsLeft: 5, nextStartAt: null })
  vi.spyOn(location, "assign").mockImplementation(openPage)
  vi.spyOn(location, "replace").mockImplementation(loadPage)
})

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe("a user with a password", () => {
  it("sees both forms ask for it, even with Google's answer in the URL", async () => {
    await open(ada, "?googleConfirmed=1")

    expect(screen.getByLabelText("Password", { selector: "input" })).toBeTruthy()
    await press("Download your data first")

    expect(download().getByLabelText("Password", { selector: "input" })).toBeTruthy()
    expect(screen.queryByText(CONFIRMED_LINE)).toBeNull()
    expect(screen.queryByRole("button", { name: "Confirm with Google" })).toBeNull()
  })
})

describe("leaving with no password", () => {
  it("hides the form behind the confirm step, and doesn't take focus on load", async () => {
    await open(adaWithGoogleOnly)

    expect(screen.getByText("First, confirm it's you")).toBeTruthy()
    expect(screen.queryByRole("checkbox")).toBeNull()
    expect(screen.queryByRole("button", { name: "Leave Laneway" })).toBeNull()
    expect(document.activeElement).toBe(document.body)
  })

  it("opens the form back from Google and leaves without a password, with the export still closed", async () => {
    vi.mocked(leaveLaneway).mockResolvedValue(undefined)
    await comeBackFor("leave", "?googleConfirmed=1")
    expect(document.activeElement).toBe(screen.getByText(CONFIRMED_LINE))
    expect(screen.getByRole("button", { name: "Download your data first" })).toBeTruthy()

    await userEvent.click(screen.getByRole("checkbox"))
    await press("Leave Laneway")

    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledWith("/left"))
    expect(vi.mocked(leaveLaneway).mock.calls[0]?.[0]).toStrictEqual({ password: undefined })
  })

  it("goes back to the confirm step once the confirmation has run out", async () => {
    vi.mocked(leaveLaneway).mockRejectedValue(apiError(400, [
      { field: null, code: "requiresGoogleConfirmation" },
    ]))
    await comeBackFor("leave", "?googleConfirmed=1")

    await userEvent.click(screen.getByRole("checkbox"))
    await press("Leave Laneway")

    expect((await screen.findByRole("alert")).textContent).toBe("Your Google confirmation ran out. Confirm again to carry on.")
    expect(screen.queryByRole("checkbox")).toBeNull()
  })

  it("doesn't send a user to Google when a workspace has no other admin", async () => {
    vi.mocked(previewDeletion).mockResolvedValue({
      ...nothingInTheWay,
      soleAdminWorkspaces: [
        { id: "design-id", name: "Design" },
      ],
    })
    await open(adaWithGoogleOnly)

    expect(screen.getByText("You're the only admin of Design. Make someone else an admin there first.")).toBeTruthy()
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Confirm with Google" }).disabled).toBe(true)
  })
})

describe("the export with no password", () => {
  it("opens the download back from Google, not the form that leaves", async () => {
    vi.mocked(downloadDataExport).mockResolvedValue(new File([], "laneway-data-export-2026-12-28.zip"))
    await comeBackFor("export", "?googleConfirmed=1")

    expect(download().getByText(CONFIRMED_LINE)).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Download your data" }))
    expect(screen.queryByRole("checkbox")).toBeNull()
    await userEvent.click(download().getByRole("button", { name: "Download" }))

    expect(await screen.findByText(/^Saved laneway-data-export-2026-12-28\.zip\./)).toBeTruthy()
    expect(vi.mocked(downloadDataExport).mock.calls[0]?.[0]).toBeUndefined()
    expect(saveFile).toHaveBeenCalledOnce()
  })

  it("asks for a new confirmation for the next download", async () => {
    vi.mocked(downloadDataExport).mockResolvedValue(new File([], "laneway-data-export-2026-12-28.zip"))
    await comeBackFor("export", "?googleConfirmed=1")
    await userEvent.click(download().getByRole("button", { name: "Download" }))
    await userEvent.click(await screen.findByRole("button", { name: "Done" }))

    await press("Download your data first")

    expect(download().getByRole("button", { name: "Confirm with Google" })).toBeTruthy()
    expect(download().queryByText(CONFIRMED_LINE)).toBeNull()
  })

  it("asks again after a dropped download, because laneway-api had already used the confirmation", async () => {
    vi.mocked(downloadDataExport).mockRejectedValue(new ExportDroppedError(new TypeError("network error")))
    await comeBackFor("export", "?googleConfirmed=1")

    await userEvent.click(download().getByRole("button", { name: "Download" }))

    expect(await screen.findByText("The download stopped before it finished. Start it again. It counted as one of your 5 a day.")).toBeTruthy()
    expect(download().getByRole("button", { name: "Confirm with Google" })).toBeTruthy()
  })

  it("asks again after a cancelled download, because laneway-api may have used the confirmation before it replied", async () => {
    vi.mocked(downloadDataExport).mockImplementation(async (_, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")))
    }))
    await comeBackFor("export", "?googleConfirmed=1")
    await userEvent.click(download().getByRole("button", { name: "Download" }))
    await userEvent.click(download().getByRole("button", { name: "Cancel" }))

    await press("Download your data first")

    expect(await download().findByRole("button", { name: "Confirm with Google" })).toBeTruthy()
    expect(download().queryByText(CONFIRMED_LINE)).toBeNull()
  })

  it("keeps the confirmation while another download runs", async () => {
    vi.mocked(downloadDataExport).mockRejectedValue(apiError(409, [
      { field: null, code: "exportRunning" },
    ]))
    await comeBackFor("export", "?googleConfirmed=1")

    await userEvent.click(download().getByRole("button", { name: "Download" }))

    expect(await screen.findByText(/^A download of your data is already running/)).toBeTruthy()
    expect(download().getByText(CONFIRMED_LINE)).toBeTruthy()
  })

  it("says only once that the confirmation ran out", async () => {
    vi.mocked(downloadDataExport).mockRejectedValue(apiError(400, [
      { field: null, code: "requiresGoogleConfirmation" },
    ]))
    await comeBackFor("export", "?googleConfirmed=1")

    await userEvent.click(download().getByRole("button", { name: "Download" }))

    expect((await screen.findByRole("alert")).textContent).toBe("Your Google confirmation ran out. Confirm again to carry on.")
  })

  it("puts Google's refusal beside the download that asked", async () => {
    await comeBackFor("export", "?googleError=wrongAccount")

    expect(download().getByText("That isn't the Google account linked to you. Confirm with the one you sign in with.")).toBeTruthy()
    expect(screen.getAllByRole("alert")).toHaveLength(1)
  })

  it("doesn't send a user to Google with no downloads left today", async () => {
    vi.mocked(getDataExportStatus).mockResolvedValue({ lastCompletedAt: null, startsLeft: 0, nextStartAt: "2026-12-29T09:00:00Z" })
    await open(adaWithGoogleOnly)

    await press("Download your data first")

    expect(await download().findByText(/^You've started 5 downloads in the last 24 hours\./)).toBeTruthy()
    expect(download().getByRole<HTMLButtonElement>("button", { name: "Confirm with Google" }).disabled).toBe(true)
  })
})
