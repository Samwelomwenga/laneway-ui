import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsTestingAdapter } from "nuqs/adapters/testing"
import { afterEach, beforeEach, expect, it } from "vitest"
import { LeaveForm } from "@/app/(protected)/settings/leave-form"
import { SignInBlockProvider } from "@/app/(protected)/settings/sign-in-block"
import { useGoogleConfirmation } from "@/hooks/use-google-confirmation"
import { profileKeys } from "@/lib/queries/keys"
import { ada } from "@/test/profile"

const queryClient = new QueryClient()

function LeavingOn({ deletionDate }: Readonly<{ deletionDate: string }>) {
  const confirmation = useGoogleConfirmation("Leave", "leave")
  return <LeaveForm deletionDate={deletionDate} soleAdminOf={[]} confirmation={confirmation} />
}

function leavingOn(deletionDate: string) {
  return (
    <NuqsTestingAdapter>
      <QueryClientProvider client={queryClient}>
        <SignInBlockProvider>
          <LeavingOn deletionDate={deletionDate} />
        </SignInBlockProvider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  )
}

function leaveButton() {
  return screen.getByRole<HTMLButtonElement>("button", { name: "Leave Laneway" })
}

beforeEach(() => {
  queryClient.setQueryDefaults(profileKeys.me(), { staleTime: Infinity })
  queryClient.setQueryData(profileKeys.me(), ada)
})

afterEach(cleanup)

it("asks again when the deletion date moves after the user ticked the box", async () => {
  const { rerender } = render(leavingOn("Jan 9, 2027"))
  await userEvent.click(screen.getByRole("checkbox"))
  expect(leaveButton().disabled).toBe(false)

  rerender(leavingOn("Jan 10, 2027"))

  expect(screen.getByRole("checkbox", { name: /deleted on Jan 10, 2027/ }).getAttribute("aria-checked")).toBe("false")
  expect(leaveButton().disabled).toBe(true)
})
