import type { OnUrlUpdateFunction } from "nuqs/adapters/testing"
import type * as ProfileApi from "@/lib/api/profile"
import type { Session } from "@/types/api/auth"
import type { Profile } from "@/types/api/user"
import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { PasswordAndGooglePane } from "@/app/(protected)/settings/panes"
import { SignInBlockBanner, SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"
import { addPassword, changePassword, startGoogleConfirmation, startGoogleLink, unlinkGoogle } from "@/lib/api/auth"
import { NetworkError } from "@/lib/api/errors"
import { getProfile } from "@/lib/api/profile"
import { listSessions } from "@/lib/api/sessions"
import { apiError } from "@/test/api-errors"
import { ada } from "@/test/profile"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")
vi.mock("@/lib/api/sessions")
vi.mock("@/lib/api/profile", async importOriginal => ({
  ...await importOriginal<typeof ProfileApi>(),
  getProfile: vi.fn(),
}))

const GOOGLE_URL = "https://accounts.google.com/o/oauth2/v2/auth?state=s"

const LINKED: Partial<Profile> = { googleLinkedAt: "2026-12-01T09:00:00Z" }

const GOOGLE_ONLY: Partial<Profile> = { ...LINKED, hasPassword: false }

const CONFIRMED_LINE = "Confirmed with Google. Finish within 5 minutes."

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

const openPage = vi.fn<(url: string | URL) => void>()

const onUrlUpdate = vi.fn<OnUrlUpdateFunction>()

async function open(profile: Partial<Profile> = {}, searchParams = "") {
  vi.mocked(getProfile).mockResolvedValue({
    ...ada,
    ...profile,
  })
  renderWithQueries(
    <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate} hasMemory>
      <SignInBlockProvider>
        <SignInBlockBanner />
        <PasswordAndGooglePane />
      </SignInBlockProvider>
    </NuqsTestingAdapter>,
  )
  await screen.findByRole("region", { name: "Google" })
}

function row(name: "Password" | "Google") {
  return within(screen.getByRole("region", { name }))
}

function passwordInput() {
  return screen.getByLabelText<HTMLInputElement>("Password", { selector: "input" })
}

function passwordInputs() {
  return screen.queryAllByLabelText("Password", { selector: "input" })
}

async function press(name: string) {
  await userEvent.click(screen.getByRole("button", { name }))
}

async function submitChange() {
  await press("Change password")
  await userEvent.type(screen.getByLabelText("Current password"), "old horse")
  await userEvent.type(screen.getByLabelText("New password"), "a new strong password")
  await press("Change password")
}

async function submitNewPassword() {
  await userEvent.type(screen.getByLabelText("New password"), "a new strong password")
  await press("Add password")
}

async function submitGoogle(label: "Link Google" | "Unlink Google") {
  await press(label)
  await userEvent.type(passwordInput(), "correct horse")
  await press(label)
}

function profileBecomes(profile: Partial<Profile>) {
  vi.mocked(getProfile).mockResolvedValue({
    ...ada,
    ...profile,
  })
}

beforeEach(() => {
  vi.mocked(listSessions).mockResolvedValue([thisDevice])
  vi.spyOn(location, "assign").mockImplementation(openPage)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe("the two rows", () => {
  it("offers a change and a link to a user with only a password", async () => {
    await open()

    expect(row("Password").getByRole("button", { name: "Change password" })).toBeTruthy()
    expect(row("Google").getByRole("button", { name: "Link Google" })).toBeTruthy()
  })

  it("says when Google was linked, in the user's time zone, and offers to unlink it", async () => {
    await open({ googleLinkedAt: "2026-12-01T22:30:00Z" })

    expect(row("Google").getByText("Linked on Dec 2, 2026.")).toBeTruthy()
    expect(row("Google").getByRole("button", { name: "Unlink Google" })).toBeTruthy()
  })

  it("offers no unlink to a user with no password, and says why", async () => {
    await open(GOOGLE_ONLY)

    expect(row("Password").getByRole("button", { name: "Add password" })).toBeTruthy()
    expect(row("Google").getByText("Linked on Dec 1, 2026. Google is your only way in. Add a password before you unlink it.")).toBeTruthy()
    expect(row("Google").queryByRole("button")).toBeNull()
  })

  it("offers no unlink while an undo would need Google, and gives the date", async () => {
    await open({ ...LINKED, googleUnlinkableAt: "2027-01-04T09:00:00Z" })

    expect(row("Google").getByText("Linked on Dec 1, 2026. Google is how you'd undo an email change right now. You can unlink it after Jan 4, 2027.")).toBeTruthy()
    expect(row("Google").queryByRole("button")).toBeNull()
  })

  it("opens one row at a time, and gives focus back to the button on Cancel", async () => {
    await open()

    await press("Change password")
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "Change password" }))
    await press("Link Google")
    expect(screen.queryByLabelText("Current password")).toBeNull()
    await press("Cancel")

    expect(screen.queryByLabelText("Password", { selector: "input" })).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Link Google" }))
  })
})

describe("changing a password", () => {
  it("disables the button while the change is pending", async () => {
    vi.mocked(changePassword).mockReturnValue(new Promise(() => {}))
    await open()

    await submitChange()

    expect((await screen.findByRole<HTMLButtonElement>("button", { name: "Checking…" })).disabled).toBe(true)
  })

  it("closes the row and names the devices the change signed out", async () => {
    vi.mocked(listSessions)
      .mockResolvedValueOnce([thisDevice, phone])
      .mockResolvedValueOnce([thisDevice])
    vi.mocked(changePassword).mockResolvedValue(undefined)
    await open()

    await submitChange()

    const done = await screen.findByRole("status")
    expect(done.textContent).toContain("Your password changed.")
    expect(done.textContent).toContain("Safari on iOS")
    expect(document.activeElement).toBe(done)
    expect(changePassword).toHaveBeenCalledWith({ currentPassword: "old horse", newPassword: "a new strong password" })
    expect(screen.queryByLabelText("Current password")).toBeNull()
  })

  it("says every other device was signed out when the list can't be read", async () => {
    vi.mocked(listSessions).mockRejectedValue(new NetworkError(new TypeError("offline")))
    vi.mocked(changePassword).mockResolvedValue(undefined)
    await open()

    await submitChange()

    expect((await screen.findByRole("status")).textContent).toContain("Every other device was signed out.")
  })

  it("puts an incorrect password on its field", async () => {
    vi.mocked(changePassword).mockRejectedValue(apiError(400, [
      { field: "currentPassword", code: "wrongPassword" },
    ]))
    await open()

    await submitChange()

    expect(await screen.findByText("Incorrect password.")).toBeTruthy()
  })

  it("shows the sign-in block on a 429", async () => {
    vi.mocked(changePassword).mockRejectedValue(apiError(429, [], 120))
    await open()

    await submitChange()

    expect(await screen.findByText("Too many incorrect passwords. Try again in about 2 minutes.")).toBeTruthy()
    expect(screen.getByText(/^Sign-in block for/)).toBeTruthy()
  })

  it("says something went wrong when laneway-api can't be reached", async () => {
    vi.mocked(changePassword).mockRejectedValue(new NetworkError(new TypeError("offline")))
    await open()

    await submitChange()

    expect(await screen.findByText("Something went wrong. Try again.")).toBeTruthy()
  })
})

describe("adding a password", () => {
  it("asks for a Google confirmation first, and sends the browser to Google", async () => {
    vi.mocked(startGoogleConfirmation).mockResolvedValue({ url: GOOGLE_URL })
    await open(GOOGLE_ONLY)

    await press("Add password")
    expect(screen.getByText("First, confirm it's you")).toBeTruthy()
    expect(screen.queryByLabelText("New password")).toBeNull()
    await press("Confirm with Google")

    await vi.waitFor(() => expect(openPage).toHaveBeenCalledExactlyOnceWith(GOOGLE_URL))
    expect(startGoogleConfirmation).toHaveBeenCalledWith("Password")
  })

  it.each([
    [
      apiError(503, [
        { field: null, code: "googleUnavailable" },
      ]),
      "Couldn't reach Google. Try again.",
    ],
    [
      apiError(429, [], 30),
      "Try again in about 30 seconds.",
    ],
    [
      new NetworkError(new TypeError("offline")),
      "Couldn't reach Laneway. Check your connection and try again.",
    ],
  ])("stays on the confirm step when the trip to Google can't start: %s", async (error, copy) => {
    vi.mocked(startGoogleConfirmation).mockRejectedValue(error)
    await open(GOOGLE_ONLY)

    await press("Add password")
    await press("Confirm with Google")

    expect((await screen.findByRole("alert")).textContent).toBe(copy)
    expect(openPage).not.toHaveBeenCalled()
  })

  it("opens the form back from Google, then says the password was added", async () => {
    vi.mocked(addPassword).mockResolvedValue(undefined)
    await open(GOOGLE_ONLY, "?googleConfirmed=1")
    expect(screen.getByText(CONFIRMED_LINE)).toBeTruthy()

    profileBecomes(LINKED)
    await submitNewPassword()

    expect(await screen.findByText("You have a password now.")).toBeTruthy()
    expect(addPassword).toHaveBeenCalledWith({ newPassword: "a new strong password" })
    expect(await screen.findByRole("button", { name: "Change password" })).toBeTruthy()
  })

  it("keeps the form when laneway-api refuses the password, because the confirmation still counts", async () => {
    vi.mocked(addPassword).mockRejectedValue(apiError(400, [
      { field: "newPassword", code: "commonPassword" },
    ]))
    await open(GOOGLE_ONLY, "?googleConfirmed=1")

    await submitNewPassword()

    expect(await screen.findByText("Use a stronger password. That one is so common it's easy to guess.")).toBeTruthy()
    expect(screen.getByText(CONFIRMED_LINE)).toBeTruthy()
  })

  it("goes back to the confirm step once the confirmation has run out, and stays there after Cancel", async () => {
    vi.mocked(addPassword).mockRejectedValue(apiError(400, [
      { field: null, code: "requiresGoogleConfirmation" },
    ]))
    await open(GOOGLE_ONLY, "?googleConfirmed=1")

    await submitNewPassword()

    expect((await screen.findByRole("alert")).textContent).toBe("Your Google confirmation ran out. Confirm again to carry on.")
    expect(screen.queryByLabelText("New password")).toBeNull()
    await press("Cancel")
    await press("Add password")
    expect(screen.getByRole("button", { name: "Confirm with Google" })).toBeTruthy()
  })

  it("doesn't blame incorrect passwords for a 429, because the user has none", async () => {
    vi.mocked(addPassword).mockRejectedValue(apiError(429, [], 30))
    await open(GOOGLE_ONLY, "?googleConfirmed=1")

    await submitNewPassword()

    expect((await screen.findByRole("alert")).textContent).toBe("Try again in about 30 seconds.")
    expect(screen.queryByText(/^Sign-in block for/)).toBeNull()
  })

  it("keeps the form and what's typed when laneway-api can't be reached for the profile either", async () => {
    vi.mocked(addPassword).mockRejectedValue(new NetworkError(new TypeError("offline")))
    await open(GOOGLE_ONLY, "?googleConfirmed=1")
    vi.mocked(getProfile).mockReset().mockRejectedValue(new NetworkError(new TypeError("offline")))

    await submitNewPassword()

    await vi.waitFor(() => expect(getProfile).toHaveBeenCalledOnce())
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(screen.getByRole("alert").textContent).toBe("Something went wrong. Try again.")
    expect(screen.getByLabelText<HTMLInputElement>("New password").value).toBe("a new strong password")
    expect(screen.getByText(CONFIRMED_LINE)).toBeTruthy()
  })

  it("closes the form when another tab added a password first", async () => {
    vi.mocked(addPassword).mockRejectedValue(apiError(409, [
      { field: null, code: "hasPassword" },
    ]))
    await open(GOOGLE_ONLY, "?googleConfirmed=1")
    profileBecomes(LINKED)

    await submitNewPassword()

    expect((await screen.findByRole("alert")).textContent).toBe("You already have a password.")
    expect(screen.queryByLabelText("New password")).toBeNull()
    expect(await screen.findByRole("button", { name: "Change password" })).toBeTruthy()
  })

  it("ignores a confirmation for a user who has a password by now", async () => {
    await open({}, "?googleConfirmed=1")

    expect(screen.queryByLabelText("New password")).toBeNull()
  })
})

describe("linking Google", () => {
  it("takes the password, then sends the browser to Google", async () => {
    vi.mocked(startGoogleLink).mockResolvedValue({ url: GOOGLE_URL })
    await open()

    await submitGoogle("Link Google")

    await vi.waitFor(() => expect(openPage).toHaveBeenCalledExactlyOnceWith(GOOGLE_URL))
    expect(startGoogleLink).toHaveBeenCalledWith({ password: "correct horse" }, expect.anything())
    expect(passwordInput().value).toBe("")
  })

  it("can't be cancelled once it's on its way to Google", async () => {
    vi.mocked(startGoogleLink).mockReturnValue(new Promise(() => {}))
    await open()

    await submitGoogle("Link Google")

    expect((await screen.findByRole<HTMLButtonElement>("button", { name: "Checking…" })).disabled).toBe(true)
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(true)
  })

  it("stays in Laneway when the user left the pane before laneway-api answered", async () => {
    const reply = Promise.withResolvers<{ url: string }>()
    vi.mocked(startGoogleLink).mockReturnValue(reply.promise)
    await open()
    await submitGoogle("Link Google")

    cleanup()
    reply.resolve({ url: GOOGLE_URL })
    await new Promise(resolve => setTimeout(resolve, 20))

    expect(openPage).not.toHaveBeenCalled()
  })

  it("says Google is already linked when another tab linked it first, and closes the form", async () => {
    vi.mocked(startGoogleLink).mockRejectedValue(apiError(409, [
      { field: null, code: "hasGoogleLink" },
    ]))
    await open()
    profileBecomes(LINKED)

    await submitGoogle("Link Google")

    expect((await screen.findByRole("alert")).textContent).toBe("Google is already linked.")
    expect(passwordInputs()).toHaveLength(0)
    expect(await screen.findByText("Linked on Dec 1, 2026.")).toBeTruthy()
  })
})

describe("unlinking Google", () => {
  it("closes the row and names the devices it signed out", async () => {
    vi.mocked(listSessions)
      .mockResolvedValueOnce([thisDevice, phone])
      .mockResolvedValueOnce([thisDevice])
    vi.mocked(unlinkGoogle).mockResolvedValue(undefined)
    await open(LINKED)
    profileBecomes({})

    await submitGoogle("Unlink Google")

    const done = await screen.findByRole("status")
    expect(done.textContent).toContain("Google is unlinked.")
    expect(done.textContent).toContain("Safari on iOS")
    expect(unlinkGoogle).toHaveBeenCalledWith({ password: "correct horse" })
    expect(await screen.findByRole("button", { name: "Link Google" })).toBeTruthy()
  })

  it("explains the wait when an email change started since the page loaded, and shows the date", async () => {
    vi.mocked(unlinkGoogle).mockRejectedValue(apiError(409, [
      { field: null, code: "undoNeedsGoogle" },
    ]))
    await open(LINKED)
    profileBecomes({ ...LINKED, googleUnlinkableAt: "2027-01-04T09:00:00Z" })

    await submitGoogle("Unlink Google")

    expect((await screen.findByRole("alert")).textContent).toBe("Google is how you'd undo an email change right now, so you can't unlink it yet.")
    expect(document.activeElement).toBe(screen.getByRole("alert").parentElement)
    expect(screen.queryByRole("button", { name: "Unlink Google" })).toBeNull()
    expect(await screen.findByText(/You can unlink it after Jan 4, 2027\.$/)).toBeTruthy()
  })
})

describe.each([
  ["Link Google", {}, startGoogleLink],
  ["Unlink Google", LINKED, unlinkGoogle],
] as const)("the password on %s", (label, profile, send) => {
  it("shows an incorrect password on its field", async () => {
    vi.mocked<(current: { password: string }) => Promise<unknown>>(send).mockRejectedValue(apiError(400, [
      { field: "password", code: "wrongPassword" },
    ]))
    await open(profile)

    await submitGoogle(label)

    expect(await screen.findByText("Incorrect password.")).toBeTruthy()
  })

  it("shows the sign-in block on a 429, and Cancel still works", async () => {
    vi.mocked<(current: { password: string }) => Promise<unknown>>(send).mockRejectedValue(apiError(429, [], 120))
    await open(profile)

    await submitGoogle(label)

    expect(await screen.findByText("Too many incorrect passwords. Try again in about 2 minutes.")).toBeTruthy()
    expect(screen.getByText(/^Sign-in block for/)).toBeTruthy()
    await press("Cancel")
    expect(screen.queryByLabelText("Password", { selector: "input" })).toBeNull()
  })
})

describe("back from Google", () => {
  it.each([
    [
      "googleLinked=1",
      LINKED,
      "status",
      "Google is linked. You can sign in with it from now on. We emailed you about it.",
    ],
    [
      "googleError=linkedElsewhere",
      {},
      "alert",
      "Another Laneway user already has that Google account linked. Pick a different one, or unlink it there first.",
    ],
    [
      "googleError=cancelled",
      {},
      "status",
      "You didn't finish with Google, so nothing was linked.",
    ],
    [
      "googleError=failed",
      {},
      "alert",
      "Google didn't link. Try again.",
    ],
    [
      "googleError=tooManyRequests",
      {},
      "alert",
      "Too many tries with Google. Wait a minute, then try again.",
    ],
    [
      "googleError=wrongAccount",
      GOOGLE_ONLY,
      "alert",
      "That isn't the Google account linked to you. Confirm with the one you sign in with.",
    ],
    [
      "googleError=cancelled",
      GOOGLE_ONLY,
      "status",
      "You didn't finish with Google, so nothing changed.",
    ],
    [
      "googleError=failed",
      GOOGLE_ONLY,
      "alert",
      "We couldn't confirm it with Google. Try again.",
    ],
    [
      "googleError=tooManyRequests",
      GOOGLE_ONLY,
      "alert",
      "Too many tries with Google. Wait a minute, then try again.",
    ],
  ])("says what happened on %s, then drops it from the URL", async (query, profile, role, copy) => {
    await open(profile, `?${query}&tab=1`)

    expect(screen.getByRole(role).textContent).toBe(copy)
    await vi.waitFor(() => expect(onUrlUpdate).toHaveBeenCalled())
    expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe("?tab=1")
    expect(screen.getByRole(role).textContent).toBe(copy)
  })

  it("opens the confirm step again after a confirmation that didn't work", async () => {
    await open(GOOGLE_ONLY, "?googleError=wrongAccount")

    expect(screen.getByRole("button", { name: "Confirm with Google" })).toBeTruthy()
  })

  it("shows nothing for a value laneway-api never sends", async () => {
    await open({}, "?googleError=nope")

    expect(screen.queryByRole("alert")).toBeNull()
    expect(screen.queryByRole("status")).toBeNull()
  })

  it("drops the message once the user opens a row", async () => {
    await open({}, "?googleError=failed")

    await press("Link Google")

    expect(screen.queryByText("Google didn't link. Try again.")).toBeNull()
  })
})
