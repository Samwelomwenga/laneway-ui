import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SignInForm } from "@/app/(public)/sign-in/sign-in-form"
import { signIn } from "@/lib/api/auth"
import { NetworkError } from "@/lib/api/errors"
import { apiError } from "@/test/api-errors"
import { postedAuthMessages, renderWithQueries, stubBroadcastChannel } from "@/test/render"

vi.mock("@/lib/api/auth")

const router = vi.hoisted(() => ({
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

async function submit(email = "sam@laneway.test") {
  await userEvent.type(screen.getByLabelText("Email"), email)
  await userEvent.type(screen.getByLabelText("Password"), "correct horse")
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }))
}

beforeEach(() => {
  stubBroadcastChannel()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  postedAuthMessages.length = 0
})

describe("signInForm", () => {
  it("disables the button while the sign-in is pending", async () => {
    vi.mocked(signIn).mockReturnValue(new Promise(() => {}))
    renderWithQueries(<SignInForm returnTo="/settings" />)

    await submit()

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "One moment…" })
    expect(button.disabled).toBe(true)
  })

  it("signs in, clears the cache, tells other tabs, and goes to returnTo", async () => {
    vi.mocked(signIn).mockResolvedValue(undefined)
    const queryClient = renderWithQueries(<SignInForm returnTo="/settings/email?tab=1" />)
    queryClient.setQueryData(["profile", "me"], { id: "the last user" })
    sessionStorage.setItem("lnw:pending-signup", "sam@laneway.test")

    await submit()

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith("/settings/email?tab=1"))
    expect(signIn).toHaveBeenCalledWith({ email: "sam@laneway.test", password: "correct horse" }, expect.anything())
    expect(queryClient.getQueryData(["profile", "me"])).toBeUndefined()
    expect(sessionStorage.getItem("lnw:pending-signup")).toBeNull()
    expect(postedAuthMessages).toEqual([
      { type: "signed-in" },
    ])
  })

  it("says the credentials are incorrect on a 401", async () => {
    vi.mocked(signIn).mockRejectedValue(apiError(401, [
      { field: null, code: "invalidCredentials" },
    ]))
    renderWithQueries(<SignInForm returnTo="/" />)

    await submit()

    expect((await screen.findByText(/Those credentials are incorrect/)).textContent).toContain("Give it another go.")
    expect(router.replace).not.toHaveBeenCalled()
  })

  it("asks to confirm the email it signed in with on a 403 emailNotVerified", async () => {
    vi.mocked(signIn).mockRejectedValue(apiError(403, [
      { field: null, code: "emailNotVerified" },
    ]))
    renderWithQueries(<SignInForm returnTo="/" />)

    await submit("new@laneway.test")

    expect(await screen.findByText("new@laneway.test")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Send the link again" })).toBeTruthy()
  })

  it("counts down Retry-After on a 429", async () => {
    vi.mocked(signIn).mockRejectedValue(apiError(429, [], 540))
    renderWithQueries(<SignInForm returnTo="/" />)

    await submit()

    expect(await screen.findByText("Try again in about 9 minutes.")).toBeTruthy()
  })

  it("says something went wrong when laneway-api can't be reached", async () => {
    vi.mocked(signIn).mockRejectedValue(new NetworkError(new TypeError("offline")))
    renderWithQueries(<SignInForm returnTo="/" />)

    await submit()

    expect(await screen.findByText("Something went wrong. Try again.")).toBeTruthy()
  })
})
