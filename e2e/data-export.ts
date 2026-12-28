import type { Download, Page } from "@playwright/test"
import { expect } from "./fixtures"

export function downloadForm(page: Page) {
  return page.getByRole("region", { name: "Download your data" })
}

export async function downloadFromOpenForm(page: Page, password: string): Promise<Download> {
  await downloadForm(page).getByLabel("Password", { exact: true }).fill(password)
  return pressDownload(page)
}

export async function pressDownload(page: Page): Promise<Download> {
  const form = downloadForm(page)
  const saved = page.waitForEvent("download")
  await form.getByRole("button", { name: "Download", exact: true }).click()
  const file = await saved
  await expect(form.getByText(`Saved ${file.suggestedFilename()}. Open README.txt inside it first.`)).toBeVisible()
  await form.getByRole("button", { name: "Done" }).click()
  return file
}
