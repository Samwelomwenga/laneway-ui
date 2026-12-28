import type { Page } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { gotoHydrated, signedInUser, signIn } from "./auth"
import { confirmWithGoogle, linkGoogle, removePassword } from "./database"
import { expect, test } from "./fixtures"
import { stubGoogleFlow } from "./google"

const PANE = "/settings/password"

function row(page: Page, name: "Password" | "Google") {
  return page.getByRole("region", { name, exact: true })
}

test("a user with no password confirms with Google, adds one, then signs in with it", async ({ page }) => {
  const { email } = await signedInUser(page)
  await linkGoogle(email)
  await removePassword(email)
  const { bodies } = await stubGoogleFlow(page, "confirm", {
    path: `${PANE}?googleConfirmed=1`,
    seedCallbackWrites: async () => confirmWithGoogle(email),
  })
  const newPassword = randomUUID()

  await gotoHydrated(page, PANE)
  await expect(row(page, "Google").getByText(/Google is your only way in\. Add a password before you unlink it\.$/)).toBeVisible()
  await expect(row(page, "Google").getByRole("button")).toHaveCount(0)
  await row(page, "Password").getByRole("button", { name: "Add password" }).click()
  await page.getByRole("button", { name: "Confirm with Google" }).click()

  await expect(page.getByText("Confirmed with Google. Finish within 5 minutes.")).toBeVisible()
  await expect(page).toHaveURL(PANE)
  expect(bodies).toEqual([
    { returnTo: "Password" },
  ])
  await page.getByLabel("New password").fill(newPassword)
  await page.getByRole("button", { name: "Add password" }).click()

  await expect(page.getByText("You have a password now.")).toBeVisible()
  await expect(row(page, "Password").getByRole("button", { name: "Change password" })).toBeVisible()
  await expect(row(page, "Google").getByText(/Google is how you'd undo an email change right now\. You can unlink it after [A-Z][a-z]{2} \d/)).toBeVisible()
  await expect(row(page, "Google").getByRole("button")).toHaveCount(0)

  await page.context().clearCookies()
  await page.goto("/sign-in")
  await signIn(page, { email, password: newPassword })
  await expect(page).toHaveURL("/")
})

test("a confirmation that has run out goes back to the confirm step", async ({ page }) => {
  const { email } = await signedInUser(page)
  await linkGoogle(email)
  await removePassword(email)

  await gotoHydrated(page, `${PANE}?googleConfirmed=1`)
  await page.getByLabel("New password").fill(randomUUID())
  await page.getByRole("button", { name: "Add password" }).click()

  await expect(page.getByText("Your Google confirmation ran out. Confirm again to carry on.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Confirm with Google" })).toBeVisible()
  await expect(page.getByLabel("New password")).toHaveCount(0)
})

test("a user links Google, then unlinks it with their password", async ({ page }) => {
  const { email, password } = await signedInUser(page)
  const { bodies } = await stubGoogleFlow(page, "link", {
    path: `${PANE}?googleLinked=1`,
    seedCallbackWrites: async () => linkGoogle(email),
  })
  const google = row(page, "Google")
  const passwordField = google.getByLabel("Password", { exact: true })

  await gotoHydrated(page, PANE)
  await google.getByRole("button", { name: "Link Google" }).click()
  await passwordField.fill(password)
  await google.getByRole("button", { name: "Link Google" }).click()

  await expect(page.getByText("Google is linked. You can sign in with it from now on. We emailed you about it.")).toBeVisible()
  await expect(page).toHaveURL(PANE)
  await expect(google.getByText(/^Linked on [A-Z][a-z]{2} \d/)).toBeVisible()
  expect(bodies).toEqual([
    { password },
  ])

  await google.getByRole("button", { name: "Unlink Google" }).click()
  await passwordField.fill("not the password")
  await google.getByRole("button", { name: "Unlink Google" }).click()
  await expect(google.getByText("Incorrect password.")).toBeVisible()
  await passwordField.fill(password)
  await google.getByRole("button", { name: "Unlink Google" }).click()

  await expect(page.getByText("Google is unlinked.")).toBeVisible()
  await expect(google.getByRole("button", { name: "Link Google" })).toBeVisible()
})

test("what came back from Google is gone once the user leaves the pane", async ({ page }) => {
  await signedInUser(page)
  const settings = page.getByRole("navigation", { name: "Settings" })
  const message = page.getByText("You didn't finish with Google, so nothing was linked.")
  await gotoHydrated(page, `${PANE}?googleError=cancelled`)
  await expect(message).toBeVisible()
  await expect(page).toHaveURL(PANE)

  await settings.getByRole("link", { name: "Email" }).click()
  await expect(page.getByRole("heading", { level: 2, name: "Email" })).toBeVisible()
  await settings.getByRole("link", { name: "Password and Google" }).click()

  await expect(row(page, "Password")).toBeVisible()
  await expect(message).toHaveCount(0)
})
