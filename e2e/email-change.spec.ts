import { randomUUID } from "node:crypto"
import { gotoHydrated, signedInUser, signIn } from "./auth"
import { confirmWithGoogle, emailToken, endSessionsForUndoneEmailChange, linkGoogle, removePassword } from "./database"
import { expect, test } from "./fixtures"
import { stubGoogleFlow, stubGoogleStart } from "./google"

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

test("a user with no password undoes an email change with Google", async ({ page }) => {
  const { email } = await signedInUser(page)
  await linkGoogle(email)
  await removePassword(email)
  await confirmWithGoogle(email)
  const newEmail = `new-${email}`
  await gotoHydrated(page, "/settings/email?googleConfirmed=1")
  await page.getByLabel("New email").fill(newEmail)
  await page.getByRole("button", { name: "Send confirmation link" }).click()
  await expect(page.getByRole("heading", { name: `Changing to ${newEmail}` })).toBeVisible()
  const confirmToken = await emailToken(newEmail, "ConfirmEmailChange")
  await page.goto(`/confirm-email-change#token=${confirmToken}`)
  await page.getByRole("button", { name: "Confirm new email" }).click()
  await expect(page.getByRole("heading", { name: "Email changed" })).toBeVisible()
  const undoToken = await emailToken(email, "EmailChanged")
  const confirm = page.getByRole("button", { name: "Confirm with Google" })

  await page.goto(`/undo-email-change#token=${undoToken}&proof=google`)
  await expect(confirm).toBeVisible()
  await expect(page).toHaveURL("/undo-email-change")
  await expect(page.getByLabel("A recent password")).toHaveCount(0)
  await confirm.click()
  await expect(page.getByText("Couldn't reach Google. Try again.")).toBeVisible()

  const cancelled = await stubGoogleFlow(page, "undo-email-change", {
    path: `/undo-email-change?googleError=cancelled#token=${undoToken}&proof=google`,
  })
  await confirm.click()
  await expect(page.getByText("You didn't finish with Google, so nothing changed.")).toBeVisible()
  await expect(page).toHaveURL("/undo-email-change")

  const undone = await stubGoogleFlow(page, "undo-email-change", {
    path: "/undo-email-change?googleUndone=1",
    seedCallbackWrites: async () => endSessionsForUndoneEmailChange(newEmail),
  })
  await page.evaluate(() => localStorage.setItem("laneway:last-workspace", "workspace-1"))
  await confirm.click()
  await expect(page.getByRole("heading", { name: "Your email is back" })).toBeVisible()
  await expect(page).toHaveURL("/undo-email-change")
  await expect.poll(async () => page.evaluate(() => localStorage.getItem("laneway:last-workspace"))).toBeNull()
  expect([
    ...cancelled.bodies,
    ...undone.bodies,
  ]).toEqual([
    { token: undoToken },
    { token: undoToken },
  ])

  await stubGoogleStart(page, { path: "/sign-in?googleError=cancelled" })
  await page.getByRole("button", { name: "Continue with Google" }).click()
  await expect(page.getByText("You didn't finish with Google. Try again, or sign in with your email.")).toBeVisible()
})

test("a dead undo link says so before the trip to Google", async ({ page }) => {
  await page.goto(`/undo-email-change#token=${randomUUID()}&proof=google`)
  await page.getByRole("button", { name: "Confirm with Google" }).click()

  await expect(page.getByRole("heading", { name: "This undo link doesn't work anymore" })).toBeVisible()
  await expect(page.getByText("It may be more than 7 days old or already used.")).toBeVisible()
})

test("a link that died at Google still says so after the user comes back to it", async ({ page }) => {
  const dead = page.getByRole("heading", { name: "This undo link doesn't work anymore" })
  await gotoHydrated(page, "/undo-email-change?googleError=linkExpired")
  await expect(dead).toBeVisible()
  await expect(page).toHaveURL("/undo-email-change")

  await page.getByRole("button", { name: "Reset your password" }).click()
  await expect(page).toHaveURL("/forgot-password")
  await page.goBack()

  await expect(dead).toBeVisible()
})
