import { newUser, signIn, signUp } from "./auth"
import { markVerified } from "./database"
import { expect, test } from "./fixtures"

test("signing in returns to the page that asked for it", async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await markVerified(user.email)

  await page.goto("/settings/profile")
  await expect(page).toHaveURL("/sign-in?returnTo=%2Fsettings%2Fprofile")
  await signIn(page, user)

  await expect(page).toHaveURL("/settings/profile")
  await expect(page.getByRole("main").getByText(user.username, { exact: true })).toBeVisible()
})
