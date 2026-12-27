import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { InvitedSignUp } from "@/app/(public)/sign-up/invited-sign-up"
import { signUp, usernameAvailable } from "@/lib/api/auth"
import { pendingSignUpEmail } from "@/lib/auth/pending-sign-up"
import { TERMS_VERSION } from "@/lib/legal/versions"
import { apiError } from "@/test/api-errors"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")

const router = vi.hoisted(() => ({
  push: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

const TERMS_CHECKBOX = "I agree to the Terms of Service and have read the Privacy policy"
const AGE_CHECKBOX = "I am 18 or older"

async function tick(name: string) {
  await userEvent.click(screen.getByRole("checkbox", { name }))
}

function signUpButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Sign up" })
}

async function openForm() {
  renderWithQueries(<InvitedSignUp />)
  await userEvent.type(screen.getByLabelText("Email"), "sam@laneway.test")
  await userEvent.click(screen.getByRole("button", { name: "Continue with email" }))
}

async function submit() {
  await userEvent.type(screen.getByLabelText("First name"), "Sam")
  await userEvent.type(screen.getByLabelText("Last name"), "Otieno")
  await userEvent.type(screen.getByLabelText("Username"), "sam-o")
  await userEvent.type(screen.getByLabelText("Password"), "correct horse battery")
  await tick(TERMS_CHECKBOX)
  await tick(AGE_CHECKBOX)
  await userEvent.click(signUpButton())
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  sessionStorage.clear()
  location.hash = ""
})

describe("invitedSignUp", () => {
  it("starts with Google, returning to the home page, and an email", () => {
    renderWithQueries(<InvitedSignUp />)

    expect(screen.getByText("Continue with Google").getAttribute("href")).toBe("/api/v1/auth/google/start?returnTo=%2F")
    expect(screen.queryByLabelText("First name")).toBeNull()
  })

  it("opens the rest of the form after an email, without telling the API", async () => {
    await openForm()

    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe("sam@laneway.test")
    expect(document.activeElement).toBe(screen.getByLabelText("First name"))
    expect(signUp).not.toHaveBeenCalled()
    expect(usernameAvailable).not.toHaveBeenCalled()
  })

  it("fills in the email an invite link carries", () => {
    location.hash = "#email=a%40b.test"
    renderWithQueries(<InvitedSignUp />)

    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe("a@b.test")
  })

  it("keeps Sign up disabled until both boxes are ticked", async () => {
    await openForm()
    expect(signUpButton().disabled).toBe(true)

    await tick(TERMS_CHECKBOX)
    expect(signUpButton().disabled).toBe(true)

    await tick(AGE_CHECKBOX)
    expect(signUpButton().disabled).toBe(false)

    await tick(TERMS_CHECKBOX)
    expect(signUpButton().disabled).toBe(true)
  })

  it("opens the terms and the privacy policy in a new tab", async () => {
    await openForm()

    const links = screen.getAllByRole<HTMLAnchorElement>("link")

    expect(links.map(link => [
      link.textContent,
      link.getAttribute("href"),
      link.target,
    ])).toEqual([
      ["Terms of Service", "/terms", "_blank"],
      ["Privacy policy", "/privacy", "_blank"],
    ])
  })

  it("disables the button while the sign-up is pending", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    vi.mocked(signUp).mockReturnValue(new Promise(() => {}))
    await openForm()

    await submit()

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "One moment…" })
    expect(button.disabled).toBe(true)
  })

  it("sends the fields with the shown terms version, the age, and the browser's language and time zone, then goes to check your email", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    vi.mocked(signUp).mockResolvedValue(undefined)
    await openForm()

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
      termsVersion: TERMS_VERSION,
      ageConfirmed: true,
    }, expect.anything())
    expect(pendingSignUpEmail()).toBe("sam@laneway.test")
  })

  it("puts the API's refusal on the field it names", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    vi.mocked(signUp).mockRejectedValue(apiError(400, [
      { field: "password", code: "commonPassword" },
    ]))
    await openForm()

    await submit()

    expect(await screen.findByText("Use a stronger password. That one is so common it's easy to guess.")).toBeTruthy()
    expect(router.push).not.toHaveBeenCalled()
  })

  it("counts down Retry-After on a 429", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    vi.mocked(signUp).mockRejectedValue(apiError(429, [], 300))
    await openForm()

    await submit()

    expect(await screen.findByText("Try again in about 5 minutes.")).toBeTruthy()
  })
})
