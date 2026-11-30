import { newUser, signUp } from "./auth"
import { emailToken } from "./database"
import { expect, test } from "./fixtures"

test("signing up and verifying the email lands on the boards", async ({ page }) => {
  const user = newUser()
  await signUp(page, user)

  const token = await emailToken(user.email, "VerifyEmail")
  await page.goto(`/verify-email#token=${token}`)
  await page.getByRole("button", { name: "Verify my email" }).click()

  await expect(page).toHaveURL("/")
  await expect(page.getByRole("heading", { name: "You're in." })).toBeVisible()
})

test("a used verify link says it doesn't work anymore", async ({ page, context }) => {
  const user = newUser()
  await signUp(page, user)
  const token = await emailToken(user.email, "VerifyEmail")
  await page.goto(`/verify-email#token=${token}`)
  await page.getByRole("button", { name: "Verify my email" }).click()
  await expect(page).toHaveURL("/")
  await context.clearCookies()

  await page.goto(`/verify-email#token=${token}`)
  await page.getByRole("button", { name: "Verify my email" }).click()

  await expect(page.getByRole("heading", { name: "This link doesn't work anymore" })).toBeVisible()
})
