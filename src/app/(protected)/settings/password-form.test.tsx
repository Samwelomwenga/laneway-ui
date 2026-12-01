import type { Session } from "@/types/api/auth"
import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { PasswordForm } from "@/app/(protected)/settings/password-form"
import { SignInBlockBanner, SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"
import { changePassword } from "@/lib/api/auth"
import { NetworkError } from "@/lib/api/errors"
import { listSessions } from "@/lib/api/sessions"
import { apiError } from "@/test/api-errors"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")
vi.mock("@/lib/api/sessions")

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

function renderForm() {
  renderWithQueries(
    <SignInBlockProvider>
      <SignInBlockBanner />
      <PasswordForm />
    </SignInBlockProvider>,
  )
}

async function submit() {
  await userEvent.type(screen.getByLabelText("Current password"), "old horse")
  await userEvent.type(screen.getByLabelText("New password"), "a new strong password")
  await userEvent.click(screen.getByRole("button", { name: "Change password" }))
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe("passwordForm", () => {
  it("disables the button while the change is pending", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice])
    vi.mocked(changePassword).mockReturnValue(new Promise(() => {}))
    renderForm()

    await submit()

    const button = await screen.findByRole<HTMLButtonElement>("button", { name: "Checking…" })
    expect(button.disabled).toBe(true)
  })

  it("names the devices the change signed out", async () => {
    vi.mocked(listSessions)
      .mockResolvedValueOnce([thisDevice, phone])
      .mockResolvedValueOnce([thisDevice])
    vi.mocked(changePassword).mockResolvedValue(undefined)
    renderForm()

    await submit()

    expect((await screen.findByRole("status")).textContent).toContain("Safari on iOS")
    expect(changePassword).toHaveBeenCalledWith({ currentPassword: "old horse", newPassword: "a new strong password" })
    expect(screen.getByLabelText<HTMLInputElement>("Current password").value).toBe("")
  })

  it("says every other device was signed out when the list can't be read", async () => {
    vi.mocked(listSessions).mockRejectedValue(new NetworkError(new TypeError("offline")))
    vi.mocked(changePassword).mockResolvedValue(undefined)
    renderForm()

    await submit()

    expect((await screen.findByRole("status")).textContent).toContain("Every other device was signed out.")
  })

  it("puts an incorrect password on its field", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice])
    vi.mocked(changePassword).mockRejectedValue(apiError(400, [
      { field: "currentPassword", code: "wrongPassword" },
    ]))
    renderForm()

    await submit()

    expect(await screen.findByText("Incorrect password.")).toBeTruthy()
  })

  it("shows the sign-in block on a 429", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice])
    vi.mocked(changePassword).mockRejectedValue(apiError(429, [], 120))
    renderForm()

    await submit()

    expect(await screen.findByText("Too many incorrect passwords. Try again in about 2 minutes.")).toBeTruthy()
    expect((await screen.findAllByRole("alert")).some(alert => alert.textContent.includes("Sign-in block for"))).toBe(true)
  })

  it("says something went wrong when laneway-api can't be reached", async () => {
    vi.mocked(listSessions).mockResolvedValue([thisDevice])
    vi.mocked(changePassword).mockRejectedValue(new NetworkError(new TypeError("offline")))
    renderForm()

    await submit()

    expect(await screen.findByText("Something went wrong. Try again.")).toBeTruthy()
  })
})
