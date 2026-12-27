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

  await expect(page.getByLabel("First name")).toHaveValue("")
  await expect(page.getByRole("checkbox", { name: "I agree to the Terms of Service" })).not.toBeChecked()
  await expect(page).toHaveURL("/sign-up")
})

test("an invite's sign-up link prefills the email and says why", async ({ page }) => {
  await page.goto("/sign-up#email=a%40b.test")

  await expect(page.getByLabel("Email")).toHaveValue("a@b.test")
  await expect(page.getByText("Sign up with this email to join the boards you were invited to.")).toBeVisible()
})
