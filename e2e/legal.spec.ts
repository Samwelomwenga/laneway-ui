import { expect, test } from "./fixtures"

test("the legal pages open to a signed-out visitor and list their sections", async ({ page }) => {
  await page.goto("/privacy")

  const contents = page.getByRole("navigation", { name: "Contents" })
  await contents.getByRole("link", { name: "Your rights" }).click()

  await expect(page).toHaveURL("/privacy#your-rights")
  await expect(page.getByRole("link", { name: "privacy@samwelomwenga.com" }).last()).toBeVisible()
})

test("an unknown version address is not found", async ({ page }) => {
  await page.goto("/terms/2001-01-01")

  await expect(page.getByRole("heading", { level: 1, name: "We can't find that page" })).toBeVisible()
})
