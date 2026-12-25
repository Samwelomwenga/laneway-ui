import type { Download, Page } from "@playwright/test"
import { expect } from "./fixtures"

export async function downloadFromOpenForm(page: Page, password: string): Promise<Download> {
  const form = page.getByRole("region", { name: "Download your data" })
  await form.getByLabel("Password", { exact: true }).fill(password)
  const saved = page.waitForEvent("download")
  await form.getByRole("button", { name: "Download", exact: true }).click()
  const file = await saved
  await expect(form.getByText(`Saved ${file.suggestedFilename()}. Open README.txt inside it first.`)).toBeVisible()
  await form.getByRole("button", { name: "Done" }).click()
  return file
}
