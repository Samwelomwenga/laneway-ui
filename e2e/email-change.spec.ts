import { randomUUID } from "node:crypto"
import { gotoHydrated, signedInUser, signIn } from "./auth"
import { emailToken } from "./database"
import { expect, test } from "./fixtures"

test("an email change can be undone from the old address", async ({ page }) => {
  const user = await signedInUser(page)
  const newEmail = `new-${user.email}`
  await gotoHydrated(page, "/settings/email")
  await page.getByLabel("New email").fill(newEmail)
  await page.getByLabel("Password", { exact: true }).fill(user.password)
  await page.getByRole("button", { name: "Send confirmation link" }).click()
  await expect(page.getByRole("heading", { name: `Changing to ${newEmail}` })).toBeVisible()

  const confirmToken = await emailToken(newEmail, "ConfirmEmailChange")
  await page.goto(`/confirm-email-change#token=${confirmToken}`)
  await page.getByRole("button", { name: "Confirm new email" }).click()
  await expect(page.getByRole("heading", { name: "Email changed" })).toBeVisible()

  const undoToken = await emailToken(user.email, "EmailChanged")
  const newPassword = randomUUID()
  await page.goto(`/undo-email-change#token=${undoToken}`)
  await page.getByLabel("A recent password").fill(user.password)
  await page.getByLabel("New password").fill(newPassword)
  await page.getByRole("button", { name: "Undo the change" }).click()
  await expect(page.getByRole("heading", { name: "Your email is back" })).toBeVisible()

  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page).toHaveURL("/sign-in")
  await signIn(page, { email: user.email, password: newPassword })
  await expect(page).toHaveURL("/")
})
