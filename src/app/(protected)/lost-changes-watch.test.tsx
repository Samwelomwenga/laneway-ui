import { cleanup, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { LostChangesWatch } from "@/app/(protected)/lost-changes-watch"
import { Toaster } from "@/components/ui/toast"
import { getProfile } from "@/lib/api/profile"
import { addLostChanges } from "@/lib/auth/lost-changes"
import { renderWithQueries } from "@/test/render"
import { memoryStorage } from "@/test/storage"

vi.mock("@/lib/api/profile")

function signedInAs(id: string) {
  vi.mocked(getProfile).mockResolvedValue({ id } as Awaited<ReturnType<typeof getProfile>>)
}

function renderWatch() {
  renderWithQueries(
    <Toaster>
      <LostChangesWatch />
    </Toaster>,
  )
}

beforeEach(() => {
  vi.stubGlobal("sessionStorage", memoryStorage())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe("lostChangesWatch", () => {
  it("lists each change that didn't save to the user who made them, then forgets them", async () => {
    addLostChanges("sam-id", ["Rename Review to Done", "Archive Backlog, Icebox"])
    signedInAs("sam-id")

    renderWatch()

    const toast = (await screen.findByText("These changes didn't save:")).closest<HTMLElement>("[data-slot=toast]")
    expect(toast).not.toBeNull()
    const items = within(toast!).getAllByRole("listitem").map(item => item.textContent)
    expect(items).toEqual(["Rename Review to Done", "Archive Backlog, Icebox"])
    expect(sessionStorage.getItem("lnw:lost-changes")).toBeNull()
  })

  it("drops another user's changes without showing them", async () => {
    addLostChanges("sam-id", ["Rename Review to Done"])
    signedInAs("alex-id")

    renderWatch()

    await vi.waitFor(() => expect(sessionStorage.getItem("lnw:lost-changes")).toBeNull())
    expect(screen.queryByText("This change didn't save:")).toBeNull()
  })
})
