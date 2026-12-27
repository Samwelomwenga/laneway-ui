import { formatEffectiveDate, PRIVACY_VERSION, TERMS_VERSION } from "../src/lib/legal/versions"
import { signUpAccepting } from "./api"
import { gotoHydrated, newUser, signedInUser } from "./auth"
import { acceptedVersions } from "./database"
import { expect, test } from "./fixtures"

test("the pages' versions are the ones laneway-api records at sign-up", async ({ clientIp }) => {
  const user = newUser()

  const signUp = await signUpAccepting(user, TERMS_VERSION, clientIp)

  expect(signUp.ok, `the API refused terms version ${TERMS_VERSION}: ${await signUp.text()}`).toBe(true)
  expect(await acceptedVersions(user.email)).toEqual({ terms: TERMS_VERSION, privacyPolicy: PRIVACY_VERSION })
})

test("the sign-in footer opens the terms, and the terms page links on to the privacy policy", async ({ page }) => {
  await page.goto("/sign-in")

  await page.getByRole("navigation", { name: "Legal" }).getByRole("link", { name: "Terms" }).click()

  await expect(page).toHaveURL("/terms")
  await expect(page.getByRole("heading", { level: 1, name: "Terms of Service" })).toBeVisible()
  await expect(page.getByRole("main").getByText(`In effect from ${formatEffectiveDate(TERMS_VERSION)}.`)).toBeVisible()

  await page.getByRole("navigation", { name: "Legal" }).getByRole("link", { name: "Privacy" }).click()

  await expect(page).toHaveURL("/privacy")
  await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible()
  await expect(page.getByRole("main").getByText(`In effect from ${formatEffectiveDate(PRIVACY_VERSION)}.`)).toBeVisible()
})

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

test("the user menu opens the terms and the privacy policy", async ({ page }) => {
  const user = await signedInUser(page)
  const openMenu = async () => page.getByRole("button", { name: `${user.firstName} ${user.lastName}` }).click()

  await openMenu()
  const items = await page.getByRole("menu").getByRole("menuitem").allTextContents()
  const order = [
    "Settings",
    "Terms of Service",
    "Privacy policy",
    "Sign out",
  ]
  expect(items).toEqual(expect.arrayContaining(order))
  expect(order.map(item => items.indexOf(item))).toEqual(order.map(item => items.indexOf(item)).toSorted((a, b) => a - b))
  await page.getByRole("menuitem", { name: "Terms of Service" }).click()
  await expect(page).toHaveURL("/terms")

  await gotoHydrated(page, "/")
  await openMenu()
  await page.getByRole("menuitem", { name: "Privacy policy" }).click()
  await expect(page).toHaveURL("/privacy")
})
