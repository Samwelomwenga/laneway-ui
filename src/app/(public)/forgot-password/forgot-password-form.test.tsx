import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ForgotPasswordForm } from "@/app/(public)/forgot-password/forgot-password-form"
import { forgotPassword } from "@/lib/api/auth"
import { NetworkError } from "@/lib/api/errors"
import { apiError } from "@/test/api-errors"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")

async function submit() {
  await userEvent.type(screen.getByLabelText("Email"), "sam@laneway.test")
  await userEvent.click(screen.getByRole("button", { name: "Send reset link" }))
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe("forgotPasswordForm", () => {
  it("disables the button while the request is pending", async () => {
    vi.mocked(forgotPassword).mockReturnValue(new Promise(() => {}))
    renderWithQueries(<ForgotPasswordForm />)

    await submit()

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "One moment…" })
    expect(button.disabled).toBe(true)
  })

  it("asks for a reset link and says where it went", async () => {
    vi.mocked(forgotPassword).mockResolvedValue(undefined)
    renderWithQueries(<ForgotPasswordForm />)

    await submit()

    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeTruthy()
    expect(screen.getByText(/sam@laneway\.test/)).toBeTruthy()
    expect(forgotPassword).toHaveBeenCalledWith("sam@laneway.test", expect.anything())
  })

  it("starts over with an empty form after a different email is asked for", async () => {
    vi.mocked(forgotPassword).mockResolvedValue(undefined)
    renderWithQueries(<ForgotPasswordForm />)
    await submit()

    await userEvent.click(await screen.findByRole("button", { name: "Try a different email" }))

    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe("")
  })

  it("counts down Retry-After on a 429", async () => {
    vi.mocked(forgotPassword).mockRejectedValue(apiError(429, [], 45))
    renderWithQueries(<ForgotPasswordForm />)

    await submit()

    expect(await screen.findByText("Try again in about 45 seconds.")).toBeTruthy()
  })

  it("says something went wrong when laneway-api can't be reached", async () => {
    vi.mocked(forgotPassword).mockRejectedValue(new NetworkError(new TypeError("offline")))
    renderWithQueries(<ForgotPasswordForm />)

    await submit()

    expect(await screen.findByText("Something went wrong. Try again.")).toBeTruthy()
  })
})
