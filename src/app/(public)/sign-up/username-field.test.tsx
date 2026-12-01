import type { SignUpValues } from "@/app/(public)/sign-up/sign-up-form"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FormProvider, useForm } from "react-hook-form"
import { afterEach, describe, expect, it, vi } from "vitest"
import { UsernameField } from "@/app/(public)/sign-up/username-field"
import { usernameAvailable } from "@/lib/api/auth"
import { ApiError } from "@/lib/api/errors"

vi.mock("@/lib/api/auth")

function Form() {
  const form = useForm<SignUpValues>({
    defaultValues: { username: "" } as SignUpValues,
  })
  return (
    <FormProvider {...form}>
      <UsernameField />
    </FormProvider>
  )
}

function renderField() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Form />
    </QueryClientProvider>,
  )
}

function message(): string {
  return document.getElementById("username-message")?.textContent ?? ""
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe("usernameField", () => {
  it("says it's checking while the check is pending", async () => {
    vi.mocked(usernameAvailable).mockReturnValue(new Promise(() => {}))
    renderField()

    await userEvent.type(screen.getByLabelText("Username"), "Sam_1")

    expect(message()).toBe("Checking…")
  })

  it("checks the normalized name once after the pause, and says it's free", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(true)
    renderField()

    await userEvent.type(screen.getByLabelText("Username"), "Sam_1")

    await vi.waitFor(() => expect(message()).toBe("That one's free."))
    expect(usernameAvailable).toHaveBeenCalledOnce()
    const [name, options] = vi.mocked(usernameAvailable).mock.calls[0] ?? []
    expect(name).toBe("sam_1")
    expect(options?.signal).toBeInstanceOf(AbortSignal)
  })

  it("says the name is taken", async () => {
    vi.mocked(usernameAvailable).mockResolvedValue(false)
    renderField()

    await userEvent.type(screen.getByLabelText("Username"), "taken")

    await vi.waitFor(() => expect(message()).toBe("Someone already has that username. Try another."))
    expect(screen.getByLabelText("Username").getAttribute("aria-invalid")).toBe("true")
  })

  it("reads an error as unchecked, without retrying", async () => {
    vi.mocked(usernameAvailable).mockRejectedValue(new ApiError({
      status: 429,
      message: "Slow down",
      errors: [],
      traceId: null,
      retryAfterSeconds: 30,
    }))
    renderField()

    await userEvent.type(screen.getByLabelText("Username"), "busy")

    await vi.waitFor(() => expect(message()).toBe("Couldn't check that name right now. We'll check it when you sign up."))
    expect(usernameAvailable).toHaveBeenCalledOnce()
  })

  it("never checks a name in the wrong format", async () => {
    renderField()

    await userEvent.type(screen.getByLabelText("Username"), "-x")

    expect(message()).toBe("Use 3 to 50 of a-z, 0-9, _ and -, starting with a letter or digit.")
    expect(usernameAvailable).not.toHaveBeenCalled()
  })
})
