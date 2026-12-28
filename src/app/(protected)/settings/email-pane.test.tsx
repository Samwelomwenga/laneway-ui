import type * as ProfileApi from "@/lib/api/profile"
import type { Profile } from "@/types/api/user"
import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { EmailPane } from "@/app/(protected)/settings/panes"
import { SignInBlockBanner, SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"
import { changeEmail, startGoogleConfirmation } from "@/lib/api/auth"
import { getProfile } from "@/lib/api/profile"
import { apiError } from "@/test/api-errors"
import { ada, adaWithGoogleOnly } from "@/test/profile"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")
vi.mock("@/lib/api/profile", async importOriginal => ({
  ...await importOriginal<typeof ProfileApi>(),
  getProfile: vi.fn(),
}))

const GOOGLE_URL = "https://accounts.google.com/o/oauth2/v2/auth?state=s"

const CONFIRMED_LINE = "Confirmed with Google. Finish within 5 minutes."

const PENDING: Partial<Profile> = {
  pendingEmail: "new@laneway.test",
  pendingEmailExpiresAt: "2026-12-29T09:00:00Z",
}

const openPage = vi.fn<(url: string | URL) => void>()

function profileIs(profile: Profile) {
  vi.mocked(getProfile).mockResolvedValue(profile)
}

async function open(profile: Profile, searchParams = "") {
  profileIs(profile)
  renderWithQueries(
    <NuqsTestingAdapter searchParams={searchParams} hasMemory>
      <SignInBlockProvider>
        <SignInBlockBanner />
        <EmailPane />
      </SignInBlockProvider>
    </NuqsTestingAdapter>,
  )
  await screen.findByRole("heading", { level: 2, name: "Email" })
}

async function press(name: string) {
  await userEvent.click(screen.getByRole("button", { name }))
}

async function askForNewEmail() {
  await userEvent.type(screen.getByLabelText("New email"), "new@laneway.test")
  await press("Send confirmation link")
}

beforeEach(() => {
  vi.spyOn(location, "assign").mockImplementation(openPage)
})

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  vi.resetAllMocks()
})

describe("a user with a password", () => {
  it("sees the form at once and gives the password", async () => {
    vi.mocked(changeEmail).mockResolvedValue(undefined)
    await open(ada, "?googleConfirmed=1")

    expect(screen.queryByText(CONFIRMED_LINE)).toBeNull()
    await userEvent.type(screen.getByLabelText("Password", { selector: "input" }), "correct horse")
    await askForNewEmail()

    await vi.waitFor(() => expect(changeEmail).toHaveBeenCalledWith({ newEmail: "new@laneway.test", password: "correct horse" }))
    expect(screen.queryByRole("button", { name: "Confirm with Google" })).toBeNull()
  })
})

describe("a user with no password", () => {
  it("is told they sign in with Google, not with their email", async () => {
    await open({
      ...adaWithGoogleOnly,
      ...PENDING,
    })

    expect(screen.getByText("You sign in with Google, and we email you at ada@laneway.test. A new address only takes over once you open the link we send it.")).toBeTruthy()
    expect(screen.queryByText(/sign in with ada@laneway.test/)).toBeNull()
  })

  it("confirms with Google before the form shows, and the pane doesn't take focus on load", async () => {
    vi.mocked(startGoogleConfirmation).mockResolvedValue({ url: GOOGLE_URL })
    await open(adaWithGoogleOnly)

    expect(screen.getByText("First, confirm it's you")).toBeTruthy()
    expect(screen.queryByLabelText("New email")).toBeNull()
    expect(document.activeElement).toBe(document.body)
    await press("Confirm with Google")

    await vi.waitFor(() => expect(openPage).toHaveBeenCalledExactlyOnceWith(GOOGLE_URL))
    expect(startGoogleConfirmation).toHaveBeenCalledWith("Email")
  })

  it("gets the form back from Google, sends no password, then has to confirm again", async () => {
    vi.mocked(changeEmail).mockResolvedValue(undefined)
    await open(adaWithGoogleOnly, "?googleConfirmed=1")
    expect(document.activeElement).toBe(screen.getByText(CONFIRMED_LINE))
    expect(screen.queryByLabelText("Password", { selector: "input" })).toBeNull()

    profileIs({
      ...adaWithGoogleOnly,
      ...PENDING,
    })
    await askForNewEmail()

    expect(await screen.findByRole("heading", { name: "Changing to new@laneway.test" })).toBeTruthy()
    expect(vi.mocked(changeEmail).mock.calls[0]?.[0]).toStrictEqual({ newEmail: "new@laneway.test", password: undefined })
    expect(screen.getByRole("button", { name: "Confirm with Google" })).toBeTruthy()
    expect(screen.queryByText(CONFIRMED_LINE)).toBeNull()
    expect(screen.queryByRole("button", { name: "Send again" })).toBeNull()
  })

  it("sends the link again with the confirmation, and still hears that it went", async () => {
    vi.mocked(changeEmail).mockResolvedValue(undefined)
    await open({
      ...adaWithGoogleOnly,
      ...PENDING,
    }, "?googleConfirmed=1")

    await press("Send again")

    expect(await screen.findByText("We sent a new link to new@laneway.test.")).toBeTruthy()
    expect(screen.queryByRole("button", { name: "Send again" })).toBeNull()
    expect(screen.getByRole("button", { name: "Confirm with Google" })).toBeTruthy()
  })

  it("keeps the form when another user holds the address, because the confirmation still counts", async () => {
    vi.mocked(changeEmail).mockRejectedValue(apiError(409, [
      { field: "newEmail", code: "duplicate" },
    ]))
    await open(adaWithGoogleOnly, "?googleConfirmed=1")

    await askForNewEmail()

    expect(await screen.findByText("Another user already signs in with that email.")).toBeTruthy()
    expect(screen.getByText(CONFIRMED_LINE)).toBeTruthy()
  })

  it("goes back to the confirm step once the confirmation has run out", async () => {
    vi.mocked(changeEmail).mockRejectedValue(apiError(400, [
      { field: null, code: "requiresGoogleConfirmation" },
    ]))
    await open(adaWithGoogleOnly, "?googleConfirmed=1")

    await askForNewEmail()

    expect((await screen.findByRole("alert")).textContent).toBe("Your Google confirmation ran out. Confirm again to carry on.")
    expect(screen.queryByLabelText("New email")).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "First, confirm it's you" }))
  })

  it("doesn't blame incorrect passwords for a 429", async () => {
    vi.mocked(changeEmail).mockRejectedValue(apiError(429, [], 30))
    await open(adaWithGoogleOnly, "?googleConfirmed=1")

    await askForNewEmail()

    expect((await screen.findByRole("alert")).textContent).toBe("Try again in about 30 seconds.")
    expect(screen.queryByText(/^Sign-in block for/)).toBeNull()
  })

  it("gets the password field when laneway-api says they have a password by now", async () => {
    vi.mocked(changeEmail).mockRejectedValue(apiError(400, [
      { field: "password", code: "required" },
    ]))
    await open(adaWithGoogleOnly, "?googleConfirmed=1")
    profileIs(ada)

    await askForNewEmail()

    expect(await screen.findByLabelText("Password", { selector: "input" })).toBeTruthy()
  })

  it("stays on the confirm step and says why when Google was cancelled", async () => {
    await open(adaWithGoogleOnly, "?googleError=cancelled")

    expect(screen.getByText("You didn't finish with Google, so nothing changed.")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Confirm with Google" })).toBeTruthy()
  })
})
