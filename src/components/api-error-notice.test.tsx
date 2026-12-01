import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import { ApiErrorNotice } from "@/components/api-error-notice"
import { ApiError, NetworkError } from "@/lib/api/errors"

afterEach(cleanup)

describe("apiErrorNotice", () => {
  it("renders nothing with no error", () => {
    const { container } = render(<ApiErrorNotice state={null} />)

    expect(container.innerHTML).toBe("")
  })

  it("shows the copy for the error as an alert", () => {
    render(<ApiErrorNotice state={new NetworkError(new TypeError("x"))} />)

    expect(screen.getByRole("alert").textContent).toBe("Couldn't reach Laneway. Check your connection and try again.")
  })

  it("offers a retry that calls onRetry", async () => {
    const onRetry = vi.fn()
    render(
      <ApiErrorNotice
        state={new ApiError({
          status: 503,
          message: "Down",
          errors: [],
          traceId: null,
          retryAfterSeconds: null,
        })}
        onRetry={onRetry}
      />,
    )

    await userEvent.click(screen.getByRole("button", { name: "Try again" }))

    expect(screen.getByRole("alert").textContent).toContain("Something went wrong. Try again.")
    expect(onRetry).toHaveBeenCalledOnce()
  })
})
