import { gotoHydrated, signedInUser, signIn } from "./auth"
import { expect, test } from "./fixtures"

test("leaving Laneway deletes the user", async ({ page }) => {
  const user = await signedInUser(page)
  await gotoHydrated(page, "/settings/leave")
  await page.getByRole("checkbox", { name: "I understand this deletes me from Laneway for good." }).check()
  await page.getByLabel("Password", { exact: true }).fill(user.password)
  await page.getByRole("button", { name: "Leave Laneway" }).click()

  await expect(page).toHaveURL("/left")
  await expect(page.getByRole("heading", { name: "You've left Laneway" })).toBeVisible()

  await page.goto("/sign-in")
  await signIn(page, user)
  await expect(page.getByText("Those credentials are incorrect. Give it another go.")).toBeVisible()
})
