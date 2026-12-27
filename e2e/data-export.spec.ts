import type { Page } from "@playwright/test"
import { readFile } from "node:fs/promises"
import { gotoHydrated, signedInUser } from "./auth"
import { downloadFromOpenForm } from "./data-export"
import { spendExportStarts } from "./database"
import { expect, test } from "./fixtures"

function yourData(page: Page) {
  return page.getByRole("region", { name: "Your data" })
}

async function openForm(page: Page) {
  await gotoHydrated(page, "/settings/profile")
  await yourData(page).getByRole("button", { name: "Download…" }).click()
}

test("a user downloads their data from Profile", async ({ page }) => {
  const user = await signedInUser(page)
  await openForm(page)
  const section = yourData(page)
  const password = section.getByLabel("Password", { exact: true })
  const download = section.getByRole("button", { name: "Download", exact: true })
  await expect(section.getByText("A zip of everything Laneway holds about you.")).toBeVisible()
  await expect(section.getByText("5 of 5 left today")).toBeVisible()

  await password.fill("not the password")
  await download.click()
  await expect(section.getByText("Incorrect password.")).toBeVisible()
  await expect(section.getByText("5 of 5 left today")).toBeVisible()

  const file = await downloadFromOpenForm(page, user.password)
  expect(file.suggestedFilename()).toMatch(/^laneway-data-export-\d{4}-\d{2}-\d{2}\.zip$/)
  const zip = await readFile(await file.path())
  expect(zip.subarray(0, 2).toString()).toBe("PK")
  expect(zip.includes("README.txt")).toBe(true)

  await expect(section.getByText(/^Last downloaded [A-Z][a-z]{2} \d/)).toBeVisible()
  await section.getByRole("button", { name: "Download…" }).click()
  await expect(section.getByText("4 of 5 left today")).toBeVisible()

  const settings = page.getByRole("navigation", { name: "Settings" })
  await settings.getByRole("link", { name: "Email" }).click()
  await expect(page.getByRole("heading", { level: 2, name: "Email" })).toBeVisible()
  await settings.getByRole("link", { name: "Profile" }).click()
  await expect(section.getByRole("button", { name: "Download…" })).toBeVisible()
  await expect(password).toBeHidden()
  await expect(section.getByRole("button", { name: "Download…" })).not.toBeFocused()
})

test("a user with no downloads left today sees when the next one opens", async ({ page }) => {
  const user = await signedInUser(page)
  await openForm(page)
  const section = yourData(page)
  await expect(section.getByText("5 of 5 left today")).toBeVisible()
  await spendExportStarts(user.email)

  await section.getByLabel("Password", { exact: true }).fill(user.password)
  await section.getByRole("button", { name: "Download", exact: true }).click()

  await expect(section.getByText(/You've started 5 downloads in the last 24 hours\. You can start another after [A-Z][a-z]{2} \d/)).toBeVisible()
  await expect(section.getByText("0 of 5 left today")).toBeVisible()
  await expect(page.getByText("Sign-in block for")).toBeHidden()
  await expect(section.getByLabel("Password", { exact: true })).toBeDisabled()
})
