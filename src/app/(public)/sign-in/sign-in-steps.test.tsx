import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { SignInSteps } from "@/app/(public)/sign-in/sign-in-steps"
import { signIn } from "@/lib/api/auth"
import { NetworkError } from "@/lib/api/errors"
import { apiError } from "@/test/api-errors"
import { hearFromAnotherTab, postedAuthMessages, renderWithQueries, stubBroadcastChannel } from "@/test/render"

vi.mock("@/lib/api/auth")

const loadPage = vi.fn()

async function continueWith(email: string) {
  if (email !== "") {
    await userEvent.type(screen.getByLabelText("Email"), email)
  }
  await userEvent.click(screen.getByRole("button", { name: "Continue with email" }))
}

async function submit(email = "sam@laneway.test") {
  await continueWith(email)
  await userEvent.type(screen.getByLabelText("Password"), "correct horse")
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }))
}

beforeEach(() => {
  stubBroadcastChannel()
  vi.spyOn(location, "replace").mockImplementation(loadPage)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  postedAuthMessages.length = 0
})

describe("signInSteps", () => {
  it("links Google to the API's start route with the encoded returnTo", () => {
    renderWithQueries(<SignInSteps returnTo="/w/1?tab=a&b=c" />)

    expect(screen.getByText("Continue with Google").getAttribute("href")).toBe("/api/v1/auth/google/start?returnTo=%2Fw%2F1%3Ftab%3Da%26b%3Dc")
  })

  it("asks for the password only after an email, with the email kept and the focus on the password", async () => {
    renderWithQueries(<SignInSteps returnTo="/" />)
    expect(screen.queryByLabelText("Password")).toBeNull()

    await continueWith("sam@laneway.test")

    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe("sam@laneway.test")
    expect(document.activeElement).toBe(screen.getByLabelText("Password"))
    expect(signIn).not.toHaveBeenCalled()
  })

  it("stays on the email step without a real email", async () => {
    renderWithQueries(<SignInSteps returnTo="/" />)

    await continueWith("")

    expect(await screen.findByText("Enter your email.")).toBeTruthy()
    expect(screen.queryByLabelText("Password")).toBeNull()
  })

  it("reloads on the email step when another tab signs in", () => {
    const reload = vi.spyOn(location, "reload").mockImplementation(() => {})
    renderWithQueries(<SignInSteps returnTo="/" />)

    hearFromAnotherTab({ type: "signed-in" })

    expect(reload).toHaveBeenCalledOnce()
  })

  it("disables the button while the sign-in is pending", async () => {
    vi.mocked(signIn).mockReturnValue(new Promise(() => {}))
    renderWithQueries(<SignInSteps returnTo="/settings" />)

    await submit()

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "One moment…" })
    expect(button.disabled).toBe(true)
  })

  it("signs in, clears the cache, tells other tabs, and loads returnTo", async () => {
    vi.mocked(signIn).mockResolvedValue(undefined)
    const queryClient = renderWithQueries(<SignInSteps returnTo="/settings/email?tab=1" />)
    queryClient.setQueryData(["profile", "me"], { id: "the last user" })
    sessionStorage.setItem("lnw:pending-signup", "sam@laneway.test")

    await submit()

    await vi.waitFor(() => expect(loadPage).toHaveBeenCalledWith("/settings/email?tab=1"))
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
    renderWithQueries(<SignInSteps returnTo="/" />)

    await submit()

    expect((await screen.findByText(/Those credentials are incorrect/)).textContent).toContain("Give it another go.")
    expect(loadPage).not.toHaveBeenCalled()
  })

  it("asks to confirm the email it signed in with on a 403 emailNotVerified", async () => {
    vi.mocked(signIn).mockRejectedValue(apiError(403, [
      { field: null, code: "emailNotVerified" },
    ]))
    renderWithQueries(<SignInSteps returnTo="/" />)

    await submit("new@laneway.test")

    expect(await screen.findByText("new@laneway.test")).toBeTruthy()
    expect(screen.getByRole("button", { name: "Send the link again" })).toBeTruthy()
  })

  it("counts down Retry-After on a 429", async () => {
    vi.mocked(signIn).mockRejectedValue(apiError(429, [], 540))
    renderWithQueries(<SignInSteps returnTo="/" />)

    await submit()

    expect(await screen.findByText("Try again in about 9 minutes.")).toBeTruthy()
  })

  it("says something went wrong when laneway-api can't be reached", async () => {
    vi.mocked(signIn).mockRejectedValue(new NetworkError(new TypeError("offline")))
    renderWithQueries(<SignInSteps returnTo="/" />)

    await submit()

    expect(await screen.findByText("Something went wrong. Try again.")).toBeTruthy()
  })
})
