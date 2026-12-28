import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { GoogleErrorNotice } from "@/app/(public)/sign-in/google-error-notice"
import { resendVerification } from "@/lib/api/auth"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe("googleErrorNotice", () => {
  it.each([
    ["cancelled", "status", "You didn't finish with Google. Try again, or sign in with your email."],
    ["emailInUse", "alert", "A Laneway user already has this email. Sign in with your password, then link Google in settings."],
    ["failed", "alert", "Google sign-in didn't work. Try again."],
    ["tooManyRequests", "alert", "Too many tries with Google. Wait a minute, then try again."],
  ])("says what happened on %s", (googleError, role, copy) => {
    renderWithQueries(<GoogleErrorNotice googleError={googleError} />)

    expect(screen.getByRole(role).textContent).toBe(copy)
  })

  it("asks an unverified user for the email, because the URL never carries it, and resends the link", async () => {
    vi.mocked(resendVerification).mockResolvedValue(undefined)
    renderWithQueries(<GoogleErrorNotice googleError="emailNotVerified" />)
    expect(screen.getByText(/^Confirm your email first\./)).toBeTruthy()

    await userEvent.type(screen.getByLabelText("Email you signed up with"), "new@laneway.test")
    await userEvent.click(screen.getByRole("button", { name: "Send a new link" }))

    expect(await screen.findByText("If that email is waiting to be verified, a fresh link is on its way.")).toBeTruthy()
    expect(resendVerification).toHaveBeenCalledWith("new@laneway.test", expect.anything())
  })

  it.each([
    undefined,
    "wrongAccount",
    ["failed", "cancelled"],
  ])("shows nothing for %j", (googleError) => {
    renderWithQueries(<GoogleErrorNotice googleError={googleError} />)

    expect(document.body.textContent).toBe("")
  })
})
