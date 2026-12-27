import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, expect, it } from "vitest"
import { LeaveForm } from "@/app/(protected)/settings/leave-form"
import { SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"

function leavingOn(deletionDate: string) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <SignInBlockProvider>
        <LeaveForm deletionDate={deletionDate} soleAdminOf={[]} />
      </SignInBlockProvider>
    </QueryClientProvider>
  )
}

function leaveButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Leave Laneway" })
}

afterEach(cleanup)

it("asks again when the deletion date moves after the user ticked the box", async () => {
  const { rerender } = render(leavingOn("Jan 9, 2027"))
  await userEvent.click(screen.getByRole("checkbox"))
  expect(leaveButton().disabled).toBe(false)

  rerender(leavingOn("Jan 10, 2027"))

  expect(screen.getByRole("checkbox", { name: /deleted on Jan 10, 2027/ }).getAttribute("aria-checked")).toBe("false")
  expect(leaveButton().disabled).toBe(true)
})
