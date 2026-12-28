import { apiFailure } from "./api"
import { newUser, signUp, submitSignUp } from "./auth"
import { emailToken } from "./database"
import { expect, test } from "./fixtures"

test("signing up and verifying the email lands on the no-workspace edge", async ({ page }) => {
  const user = newUser()
  await signUp(page, user)

  const token = await emailToken(user.email, "VerifyEmail")
  await page.goto(`/verify-email#token=${token}`)
  await page.getByRole("button", { name: "Verify my email" }).click()

  await expect(page).toHaveURL("/")
  await expect(page.getByRole("heading", { level: 1, name: "Nowhere to put a board yet" })).toBeVisible()
})

test("a used verify link says it doesn't work anymore", async ({ page, context }) => {
  const user = newUser()
  await signUp(page, user)
  const token = await emailToken(user.email, "VerifyEmail")
  await page.goto(`/verify-email#token=${token}`)
  await page.getByRole("button", { name: "Verify my email" }).click()
  await expect(page).toHaveURL("/")
  await context.clearCookies()

  await page.goto(`/verify-email#token=${token}`)
  await page.getByRole("button", { name: "Verify my email" }).click()

  await expect(page.getByRole("heading", { name: "This link doesn't work anymore" })).toBeVisible()
})

test("a stale-terms refusal reloads the page", async ({ page }) => {
  const refusal = "The terms changed. Reload the page to read the current version."
  await page.route("**/api/v1/auth/sign-up", async route => route.fulfill(apiFailure(400, refusal, "staleTerms")))

  await submitSignUp(page, newUser())

  await expect(page.getByRole("button", { name: "Continue with email" })).toBeVisible()
  await expect(page.getByLabel("Email")).toHaveValue("")
  await expect(page).toHaveURL("/sign-up")
})

test("an invite's sign-up link opens a page about the invite, and a password fills in the address", async ({ page }) => {
  await page.goto("/sign-up#email=a%40b.test")

  await expect(page.getByRole("heading", { level: 1, name: "Join your team on Laneway" })).toBeVisible()
  await expect(page.getByText("a@b.test")).toBeVisible()
  await page.getByRole("button", { name: "Use a password instead" }).click()

  await expect(page.getByLabel("Email")).toHaveValue("a@b.test")
  await expect(page.getByLabel("First name")).toBeFocused()
})

test("sign-up opened again from sign-in drops the invite", async ({ page }) => {
  await page.goto("/sign-up#email=a%40b.test")
  await expect(page.getByRole("heading", { level: 1, name: "Join your team on Laneway" })).toBeVisible()

  await page.getByRole("link", { name: "Sign in" }).click()
  await expect(page).toHaveURL("/sign-in")
  await page.getByRole("link", { name: "Sign up" }).click()

  await expect(page).toHaveURL("/sign-up")
  await expect(page.getByRole("heading", { level: 1, name: "Sign up" })).toBeVisible()
  await expect(page.getByLabel("Email")).toHaveValue("")
})
