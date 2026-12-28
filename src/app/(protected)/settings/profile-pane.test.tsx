import type * as ProfileApi from "@/lib/api/profile"
import type { Profile } from "@/types/api/user"
import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ProfilePane } from "@/app/(protected)/settings/panes"
import { Toaster } from "@/components/ui/toast"
import { getDataExportStatus } from "@/lib/api/data-export"
import { NetworkError } from "@/lib/api/errors"
import { getProfile, updateProfile } from "@/lib/api/profile"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/data-export")

vi.mock("@/lib/api/profile", async importOriginal => ({
  ...await importOriginal<typeof ProfileApi>(),
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
}))

const PHOTO = "https://lh3.googleusercontent.com/a/ada"

const ada: Profile = {
  id: "ada-id",
  username: "ada",
  email: "ada@laneway.test",
  pendingEmail: null,
  pendingEmailExpiresAt: null,
  deletionDate: null,
  firstName: "Ada",
  lastName: "Odhiambo",
  language: "en-KE",
  timeZone: "Africa/Nairobi",
  location: null,
  phoneNumber: null,
  bio: null,
  profilePictureUrl: PHOTO,
}

async function open(profile: Partial<Profile> = {}) {
  vi.mocked(getProfile).mockResolvedValue({
    ...ada,
    ...profile,
  })
  renderWithQueries(<Toaster><ProfilePane /></Toaster>)
  await screen.findByText("ada@laneway.test")
}

function removeButton() {
  return screen.queryByRole<HTMLButtonElement>("button", { name: "Remove photo" })
}

beforeEach(() => {
  vi.mocked(getDataExportStatus).mockResolvedValue({ lastCompletedAt: null, startsLeft: 5, nextStartAt: null })
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe("the photo on the Profile pane", () => {
  it("offers no removal to a user with no photo", async () => {
    await open({ profilePictureUrl: null })

    expect(removeButton()).toBeNull()
  })

  it("removes the photo, then moves focus to the profile, because the button is gone", async () => {
    vi.mocked(updateProfile).mockResolvedValue({ ...ada, profilePictureUrl: null })
    await open()

    await userEvent.click(removeButton()!)

    await vi.waitFor(() => expect(removeButton()).toBeNull())
    expect(updateProfile).toHaveBeenCalledExactlyOnceWith({ profilePictureUrl: null })
    expect(document.activeElement?.textContent).toContain("Ada Odhiambo")
  })
  it("puts the same photo back on Undo", async () => {
    vi.mocked(updateProfile).mockImplementation(async change => ({
      ...ada,
      ...change,
    }))
    await open()
    await userEvent.click(removeButton()!)
    await screen.findByText("Removed your photo.")

    await userEvent.click(screen.getByRole("button", { name: "Undo" }))

    await vi.waitFor(() => expect(removeButton()).not.toBeNull())
    expect(updateProfile).toHaveBeenLastCalledWith({ profilePictureUrl: PHOTO })
    expect(screen.queryByText("Removed your photo.")).toBeNull()
  })

  it("offers to try again when Undo fails, because nothing else in the UI has the photo's address", async () => {
    vi.mocked(updateProfile)
      .mockResolvedValueOnce({ ...ada, profilePictureUrl: null })
      .mockRejectedValueOnce(new NetworkError(new TypeError("x")))
      .mockResolvedValueOnce(ada)
    await open()
    await userEvent.click(removeButton()!)
    await userEvent.click(await screen.findByRole("button", { name: "Undo" }))
    await screen.findByText("Couldn't put your photo back.")

    await userEvent.click(screen.getByRole("button", { name: "Try again" }))

    await vi.waitFor(() => expect(removeButton()).not.toBeNull())
    expect(updateProfile).toHaveBeenLastCalledWith({ profilePictureUrl: PHOTO })
  })

  it("can't be pressed twice while the removal runs", async () => {
    vi.mocked(updateProfile).mockReturnValue(new Promise(() => {}))
    await open()

    await userEvent.click(removeButton()!)

    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Removing…" }).disabled).toBe(true)
  })

  it("keeps the photo and says so when the removal fails", async () => {
    vi.mocked(updateProfile).mockRejectedValue(new NetworkError(new TypeError("x")))
    await open()

    await userEvent.click(removeButton()!)

    expect(await screen.findByText("Couldn't remove your photo.")).toBeTruthy()
    expect(removeButton()?.disabled).toBe(false)
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull()
  })
  it("reads the profile again after a failed removal, because laneway-api may have saved it before the reply was lost", async () => {
    vi.mocked(updateProfile).mockRejectedValue(new NetworkError(new TypeError("x")))
    await open()
    vi.mocked(getProfile).mockResolvedValue({ ...ada, profilePictureUrl: null })

    await userEvent.click(removeButton()!)

    await vi.waitFor(() => expect(removeButton()).toBeNull())
  })
})
