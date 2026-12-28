import { cleanup, fireEvent, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { InviteLanding } from "@/app/(public)/sign-up/invite-landing"
import { signUp, usernameAvailable } from "@/lib/api/auth"
import { renderWithQueries } from "@/test/render"

vi.mock("@/lib/api/auth")

const router = vi.hoisted(() => ({
  push: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}))

const INVITED_KEY = "lnw:invited-email"

function open(hash: string) {
  location.hash = hash
  renderWithQueries(<InviteLanding><p>The usual sign-up</p></InviteLanding>)
}

function emailValue() {
  return screen.getByLabelText<HTMLInputElement>("Email").value
}

beforeEach(() => {
  vi.mocked(usernameAvailable).mockResolvedValue(true)
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  sessionStorage.clear()
  location.hash = ""
})

describe("inviteLanding", () => {
  it.each(["", "#email="])("leaves the usual page alone for the fragment %j", (hash) => {
    open(hash)

    expect(screen.getByText("The usual sign-up")).toBeTruthy()
    expect(screen.queryByText("Join your team on Laneway")).toBeNull()
  })

  it("shows the invite and the address it went to, with no form yet", () => {
    open("#email=ada%2Bwork%40laneway.test")

    expect(screen.getByRole("heading", { level: 1, name: "Join your team on Laneway" })).toBeTruthy()
    expect(screen.getByText("ada+work@laneway.test")).toBeTruthy()
    expect(screen.getByText("Continue with Google").getAttribute("href")).toBe("/api/v1/auth/google/start?returnTo=%2F")
    expect(screen.queryByText("The usual sign-up")).toBeNull()
    expect(screen.queryByLabelText("Email")).toBeNull()
  })

  it("remembers the invited address only once the user leaves for Google", () => {
    open("#email=ada%40laneway.test")
    expect(sessionStorage.getItem(INVITED_KEY)).toBeNull()

    fireEvent.click(screen.getByText("Continue with Google"))

    expect(sessionStorage.getItem(INVITED_KEY)).toBe("ada@laneway.test")
  })

  it("opens the form with the address filled in for a password", async () => {
    open("#email=ada%40laneway.test")

    await userEvent.click(screen.getByRole("button", { name: "Use a password instead" }))

    expect(emailValue()).toBe("ada@laneway.test")
    expect(document.activeElement).toBe(screen.getByLabelText("First name"))
    expect(screen.queryByRole("button", { name: "Use a password instead" })).toBeNull()
  })

  it("opens straight on the form when the link asks for a password", () => {
    open("#email=ada%40laneway.test&with=password")

    expect(emailValue()).toBe("ada@laneway.test")
  })

  it("forgets the invited address once a password sign-up finishes", async () => {
    vi.mocked(signUp).mockResolvedValue(undefined)
    sessionStorage.setItem(INVITED_KEY, "ada@laneway.test")
    open("#email=ada%40laneway.test&with=password")

    await userEvent.type(screen.getByLabelText("First name"), "Ada")
    await userEvent.type(screen.getByLabelText("Last name"), "Odhiambo")
    await userEvent.type(screen.getByLabelText("Username"), "ada-o")
    await userEvent.type(screen.getByLabelText("Password"), "correct horse battery")
    for (const checkbox of screen.getAllByRole("checkbox")) {
      await userEvent.click(checkbox)
    }
    await userEvent.click(screen.getByRole("button", { name: "Sign up" }))

    await vi.waitFor(() => expect(router.push).toHaveBeenCalledWith("/check-your-email"))
    expect(sessionStorage.getItem(INVITED_KEY)).toBeNull()
  })
})
