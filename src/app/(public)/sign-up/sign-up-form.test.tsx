import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { SignUpForm } from "@/app/(public)/sign-up/sign-up-form"
import { signUp, usernameAvailable } from "@/lib/api/auth"
import { pendingSignUpEmail } from "@/lib/auth/pending-sign-up"
import { apiError } from "@/test/api-errors"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")

const router = vi.hoisted(() => ({
  push: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

async function submit() {
  await userEvent.type(screen.getByLabelText("First name"), "Sam")
  await userEvent.type(screen.getByLabelText("Last name"), "Otieno")
  await userEvent.type(screen.getByLabelText("Username"), "sam-o")
  await userEvent.type(screen.getByLabelText("Email"), "sam@laneway.test")
  await userEvent.type(screen.getByLabelText("Password"), "correct horse battery")
  await userEvent.click(screen.getByRole("button", { name: "Sign up" }))
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  sessionStorage.clear()
})

describe("signUpForm", () => {
  it("disables the button while the sign-up is pending", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    vi.mocked(signUp).mockReturnValue(new Promise(() => {}))
    renderWithQueries(<SignUpForm />)

    await submit()

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "One moment…" })
    expect(button.disabled).toBe(true)
  })

  it("sends the fields with the browser's language and time zone, then goes to check your email", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    vi.mocked(signUp).mockResolvedValue(undefined)
    renderWithQueries(<SignUpForm />)

    await submit()

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith("/check-your-email"))
    expect(signUp).toHaveBeenCalledWith({
      firstName: "Sam",
      lastName: "Otieno",
      username: "sam-o",
      email: "sam@laneway.test",
      password: "correct horse battery",
      language: navigator.language,
      timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
    }, expect.anything())
    expect(pendingSignUpEmail()).toBe("sam@laneway.test")
  })

  it("puts the API's refusal on the field it names", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    vi.mocked(signUp).mockRejectedValue(apiError(400, [
      { field: "password", code: "commonPassword" },
    ]))
    renderWithQueries(<SignUpForm />)

    await submit()

    expect(await screen.findByText("Use a stronger password. That one is so common it's easy to guess.")).toBeTruthy()
    expect(router.push).not.toHaveBeenCalled()
  })

  it("counts down Retry-After on a 429", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    vi.mocked(signUp).mockRejectedValue(apiError(429, [], 300))
    renderWithQueries(<SignUpForm />)

    await submit()

    expect(await screen.findByText("Try again in about 5 minutes.")).toBeTruthy()
  })
})
