import type { OnUrlUpdateFunction } from "nuqs/adapters/testing"
import { act, cleanup, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { UndoEmailChange } from "@/app/(public)/undo-email-change/undo-email-change"
import { refreshSession, signOut, startGoogleUndo } from "@/lib/api/auth"
import { SessionEndedError } from "@/lib/api/errors"
import { apiError } from "@/test/api-errors"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")

const GOOGLE_URL = "https://accounts.google.com/o/oauth2/v2/auth?state=s"

const GOOGLE_LINK = "#token=t-123&proof=google"

const openPage = vi.fn<(url: string | URL) => void>()

const onUrlUpdate = vi.fn<OnUrlUpdateFunction>()

const replaceState = vi.fn<History["replaceState"]>()

async function openFragment(fragment: string) {
  if (location.hash === fragment) {
    return
  }
  const changed = new Promise(resolve => addEventListener("hashchange", resolve, { once: true }))
  location.hash = fragment
  await changed
}

async function open(fragment: string, searchParams = "") {
  await openFragment(fragment)
  renderWithQueries(
    <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate} hasMemory>
      <UndoEmailChange />
    </NuqsTestingAdapter>,
  )
}

async function confirmWithGoogle() {
  await userEvent.click(await screen.findByRole("button", { name: "Confirm with Google" }))
}

beforeEach(() => {
  vi.mocked(refreshSession).mockResolvedValue(undefined)
  vi.spyOn(location, "assign").mockImplementation(openPage)
  // happy-dom fires `hashchange` on `replaceState`, which browsers don't, so the page's strip would read as a missing token.
  vi.spyOn(history, "replaceState").mockImplementation(replaceState)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe("the undo page", () => {
  it("offers Google in place of the passwords when the link says so, and calls laneway-api only on a click", async () => {
    vi.mocked(startGoogleUndo).mockResolvedValue({ url: GOOGLE_URL })
    await open(GOOGLE_LINK)

    expect(await screen.findByRole("button", { name: "Confirm with Google" })).toBeTruthy()
    expect(screen.queryByLabelText("A recent password")).toBeNull()
    expect(replaceState).toHaveBeenCalledWith(null, "", "/")
    expect(startGoogleUndo).not.toHaveBeenCalled()

    await confirmWithGoogle()

    expect(startGoogleUndo).toHaveBeenCalledWith({ token: "t-123" }, expect.anything())
    expect(openPage).toHaveBeenCalledWith(GOOGLE_URL)
  })

  it("asks for a recent password and a new one when the link doesn't mention Google", async () => {
    await open("#token=t-123")

    expect(await screen.findByLabelText("A recent password")).toBeTruthy()
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Undo the change" }).disabled).toBe(false)
    expect(screen.queryByRole("button", { name: "Confirm with Google" })).toBeNull()
  })

  it("shows a dead link before the trip to Google, without the line about incorrect passwords", async () => {
    vi.mocked(startGoogleUndo).mockRejectedValue(apiError(400, [
      { field: "token", code: "invalidToken" },
    ]))
    await open(GOOGLE_LINK)

    await confirmWithGoogle()

    expect(await screen.findByRole("heading", { name: "This undo link doesn't work anymore" })).toBeTruthy()
    expect(screen.getByText("It may be more than 7 days old or already used.")).toBeTruthy()
    expect(openPage).not.toHaveBeenCalled()
  })

  it("shows a taken address before the trip to Google", async () => {
    vi.mocked(startGoogleUndo).mockRejectedValue(apiError(409, [
      { field: null, code: "duplicate" },
    ]))
    await open(GOOGLE_LINK)

    await confirmWithGoogle()

    expect(await screen.findByRole("heading", { name: "Your old email belongs to someone else now" })).toBeTruthy()
    expect(openPage).not.toHaveBeenCalled()
  })

  it("keeps the button when Google doesn't answer, so the user can try again", async () => {
    vi.mocked(startGoogleUndo).mockRejectedValueOnce(apiError(503, [
      { field: null, code: "googleUnavailable" },
    ]))
    vi.mocked(startGoogleUndo).mockResolvedValueOnce({ url: GOOGLE_URL })
    await open(GOOGLE_LINK)

    await confirmWithGoogle()
    expect((await screen.findByRole("alert")).textContent).toBe("Couldn't reach Google. Try again.")
    await confirmWithGoogle()

    expect(openPage).toHaveBeenCalledWith(GOOGLE_URL)
  })

  it.each([
    ["cancelled", "status", "You didn't finish with Google, so nothing changed."],
    ["wrongAccount", "alert", "That isn't the Google account linked to you. Confirm with the one you sign in with."],
    ["failed", "alert", "We couldn't confirm it with Google. Try again."],
    ["tooManyRequests", "alert", "Too many tries with Google. Wait a minute, then try again."],
  ])("says what happened at Google on %s, and retries with the returned token", async (googleError, role, copy) => {
    vi.mocked(startGoogleUndo).mockResolvedValue({ url: GOOGLE_URL })
    await open(GOOGLE_LINK, `?googleError=${googleError}`)

    expect((await screen.findByRole(role)).textContent).toBe(copy)
    await confirmWithGoogle()

    expect(startGoogleUndo).toHaveBeenCalledWith({ token: "t-123" }, expect.anything())
    expect(openPage).toHaveBeenCalledWith(GOOGLE_URL)
  })

  it.each([
    ["linkExpired", "This undo link doesn't work anymore"],
    ["emailTaken", "Your old email belongs to someone else now"],
  ])("ends on %s, which comes back without a token", async (googleError, heading) => {
    await open("", `?googleError=${googleError}`)

    expect(await screen.findByRole("heading", { name: heading })).toBeTruthy()
    expect(screen.queryByText(/incorrect passwords/)).toBeNull()
  })

  it("ends the browser session once Google undid the change, and offers to sign in with Google", async () => {
    vi.mocked(refreshSession).mockRejectedValue(new SessionEndedError())
    localStorage.setItem("laneway:last-workspace", "workspace-1")
    await open("", "?googleUndone=1")

    expect(await screen.findByRole("heading", { name: "Your email is back" })).toBeTruthy()
    expect(screen.getByText("We signed everyone out. Sign in with Google.")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Continue with Google" }).getAttribute("href")).toBe("/api/v1/auth/google/start?returnTo=%2F")
    await waitFor(() => expect(localStorage.getItem("laneway:last-workspace")).toBeNull())
    expect(refreshSession).toHaveBeenCalledOnce()
  })

  it("leaves a live session alone, because anyone can write a link that says Google undid a change", async () => {
    localStorage.setItem("laneway:last-workspace", "workspace-1")
    await open("", "?googleUndone=1")

    await waitFor(() => expect(refreshSession).toHaveBeenCalledOnce())
    expect(signOut).not.toHaveBeenCalled()
    expect(localStorage.getItem("laneway:last-workspace")).toBe("workspace-1")
  })

  it("takes Google's answer out of the URL, so a reload doesn't repeat it", async () => {
    await open("", "?googleUndone=1")

    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalledWith(expect.objectContaining({ queryString: "" })))
    expect(screen.getByRole("heading", { name: "Your email is back" })).toBeTruthy()
  })

  it("starts over when the user opens another link in the same tab", async () => {
    await open("", "?googleError=linkExpired")
    expect(await screen.findByRole("heading", { name: "This undo link doesn't work anymore" })).toBeTruthy()

    await act(async () => openFragment(GOOGLE_LINK))

    expect(await screen.findByRole("button", { name: "Confirm with Google" })).toBeTruthy()
  })
})
