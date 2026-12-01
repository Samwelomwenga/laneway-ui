import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest"
import ResetPasswordPage from "@/app/(public)/reset-password/page"
import { resetPassword, signOut } from "@/lib/api/auth"
import { NetworkError, SessionEndedError } from "@/lib/api/errors"
import { apiError } from "@/test/api-errors"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")

async function submit(password = "a new strong password") {
  await userEvent.type(await screen.findByLabelText("New password"), password)
  await userEvent.click(screen.getByRole("button", { name: "Set new password" }))
}

beforeAll(async () => {
  location.hash = "#token=t-123"
  await new Promise(resolve => addEventListener("hashchange", resolve, { once: true }))
  // happy-dom fires `hashchange` on `replaceState`, which browsers don't, so the page's strip would read as a missing token.
  vi.spyOn(history, "replaceState").mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("linkForm", () => {
  it("disables the form while the link is pending", async () => {
    vi.mocked(resetPassword).mockReturnValue(new Promise(() => {}))
    renderWithQueries(<ResetPasswordPage />)

    await submit()

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Setting password…" })
    expect(button.disabled).toBe(true)
  })

  it("sends the token from the fragment with the fields, and shows the done page", async () => {
    vi.mocked(resetPassword).mockResolvedValue(undefined)
    renderWithQueries(<ResetPasswordPage />)

    await submit()

    expect(await screen.findByRole("heading", { name: "New password set" })).toBeTruthy()
    expect(resetPassword).toHaveBeenCalledWith({ token: "t-123", newPassword: "a new strong password" })
  })

  it("signs this device out after a reset, so its revoked cookies go and the sign-in page shows no notice", async () => {
    vi.mocked(resetPassword).mockResolvedValue(undefined)
    vi.mocked(signOut).mockRejectedValue(new SessionEndedError())
    sessionStorage.setItem("lnw:kicked", "ended")
    renderWithQueries(<ResetPasswordPage />)

    await submit()

    expect(await screen.findByRole("heading", { name: "New password set" })).toBeTruthy()
    expect(signOut).toHaveBeenCalledOnce()
    expect(sessionStorage.getItem("lnw:kicked")).toBeNull()
  })

  it("shows the dead page on invalidToken", async () => {
    vi.mocked(resetPassword).mockRejectedValue(apiError(400, [
      { field: "token", code: "invalidToken" },
    ]))
    renderWithQueries(<ResetPasswordPage />)

    await submit()

    expect(await screen.findByRole("heading", { name: "This reset link doesn't work anymore" })).toBeTruthy()
  })

  it("puts a refused password on its field", async () => {
    vi.mocked(resetPassword).mockRejectedValue(apiError(400, [
      { field: "newPassword", code: "commonPassword" },
    ]))
    renderWithQueries(<ResetPasswordPage />)

    await submit()

    expect(await screen.findByText("Use a stronger password. That one is so common it's easy to guess.")).toBeTruthy()
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Set new password" }).disabled).toBe(false)
  })

  it("keeps the form and says something went wrong when laneway-api can't be reached", async () => {
    vi.mocked(resetPassword).mockRejectedValue(new NetworkError(new TypeError("offline")))
    renderWithQueries(<ResetPasswordPage />)

    await submit()

    expect((await screen.findByRole("alert")).textContent).toBe("Something went wrong. Try again.")
  })
})
