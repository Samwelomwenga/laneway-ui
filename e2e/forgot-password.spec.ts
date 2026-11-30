import { randomUUID } from "node:crypto"
import { spendEmailRequests } from "./api"
import { gotoHydrated, newUser, signIn, signUp } from "./auth"
import { emailToken, markVerified } from "./database"
import { expect, test } from "./fixtures"

test("a reset link sets a new password to sign in with", async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await markVerified(user.email)

  await gotoHydrated(page, "/forgot-password")
  await page.getByLabel("Email").fill(user.email)
  await page.getByRole("button", { name: "Send reset link" }).click()
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible()

  const token = await emailToken(user.email, "ResetPassword")
  const newPassword = randomUUID()
  await page.goto(`/reset-password#token=${token}`)
  await page.getByLabel("New password").fill(newPassword)
  await page.getByRole("button", { name: "Set new password" }).click()
  await expect(page.getByRole("heading", { name: "New password set" })).toBeVisible()

  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page).toHaveURL("/sign-in")
  await signIn(page, { email: user.email, password: newPassword })
  await expect(page).toHaveURL("/")
})

test("too many reset requests say about how long to wait", async ({ page, clientIp }) => {
  await spendEmailRequests(clientIp)

  await gotoHydrated(page, "/forgot-password")
  await page.getByLabel("Email").fill(newUser().email)
  await page.getByRole("button", { name: "Send reset link" }).click()

  await expect(page.getByText(/^Try again in about .+\.$/)).toBeVisible()
})
