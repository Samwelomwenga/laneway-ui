import type { Page } from "@playwright/test"
import type { NewUser } from "./auth"
import { formatEffectiveDate, TERMS_VERSION } from "../src/lib/legal/versions"
import { gotoHydrated, signedInUser, signIn } from "./auth"
import { downloadFromOpenForm } from "./data-export"
import { moveAcceptanceTo } from "./database"
import { expect, test } from "./fixtures"

async function userOnOldTerms(page: Page): Promise<NewUser> {
  const user = await signedInUser(page)
  await moveAcceptanceTo(user.email, "2026-12-01")
  return user
}

test("new terms replace every signed-in screen until the user accepts them", async ({ page }) => {
  await userOnOldTerms(page)
  const screen = page.getByRole("heading", { level: 1, name: "The terms changed" })

  await gotoHydrated(page, "/settings/sessions")
  await expect(screen).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Settings" })).toBeHidden()

  await gotoHydrated(page, "/")
  await expect(screen).toBeVisible()
  await expect(page.getByText(`New terms took effect on ${formatEffectiveDate(TERMS_VERSION)}.`)).toBeVisible()
  await expect(page.getByRole("region", { name: "Terms of Service" }).getByRole("heading", { name: "Your account" })).toBeVisible()

  const go = page.getByRole("button", { name: "Continue to Laneway" })
  await expect(go).toBeDisabled()
  await page.getByRole("checkbox", { name: "I agree to the new Terms of Service" }).click()
  await go.click()

  await expect(screen).toBeHidden()
  await expect(page.getByRole("button", { name: "Ada Tester" })).toBeVisible()
  await page.reload()
  await expect(page.getByRole("button", { name: "Ada Tester" })).toBeVisible()
  await expect(screen).toBeHidden()
})

test("a user who won't accept can sign out, download their data, or leave Laneway", async ({ page }) => {
  const user = await userOnOldTerms(page)
  await gotoHydrated(page, "/")

  await page.getByRole("button", { name: "Sign out" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click()
  await expect(page).toHaveURL("/signed-out")

  await page.goto("/sign-in")
  await signIn(page, user)
  await page.getByRole("button", { name: "Download your data" }).click()
  await downloadFromOpenForm(page, user.password)

  await page.getByRole("button", { name: "Leave Laneway" }).click()
  const leaving = page.getByRole("region", { name: "Leave Laneway" })
  await leaving.getByRole("checkbox").click()
  await leaving.getByLabel("Password", { exact: true }).fill(user.password)
  await leaving.getByRole("button", { name: "Leave Laneway" }).click()
  await expect(page).toHaveURL("/left")
})
