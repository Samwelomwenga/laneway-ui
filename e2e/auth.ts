import type { Page } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { markVerified } from "./database"
import { expect } from "./fixtures"

export const ACCESS_COOKIE = "__Host-Http-lnw_access"

export const REFRESH_COOKIE = "__Host-Http-lnw_refresh"

export type NewUser = Readonly<{
  firstName: string
  lastName: string
  username: string
  email: string
  password: string
}>

export type Credentials = Pick<NewUser, "email" | "password">

/** A fresh user per test keeps the per-user sign-in block and email cap out of the way. */
export function newUser(): NewUser {
  const id = randomUUID().replaceAll("-", "").slice(0, 16)
  return {
    firstName: "Ada",
    lastName: "Tester",
    username: `e2e-${id}`,
    email: `e2e-${id}@example.com`,
    password: randomUUID(),
  }
}

export async function submitSignUp(page: Page, user: NewUser): Promise<void> {
  await gotoHydrated(page, "/sign-up")
  await continueWithEmail(page, user.email)
  await page.getByLabel("First name").fill(user.firstName)
  await page.getByLabel("Last name").fill(user.lastName)
  await page.getByLabel("Username").fill(user.username)
  await page.getByLabel("Password", { exact: true }).fill(user.password)
  await page.getByRole("checkbox", { name: "I agree to the Terms of Service" }).click()
  await page.getByRole("checkbox", { name: "I am 18 or older" }).click()
  await page.getByRole("button", { name: "Sign up" }).click()
}

export async function signUp(page: Page, user: NewUser): Promise<void> {
  await submitSignUp(page, user)
  await expect(page).toHaveURL("/check-your-email")
}

/**
 * The sign-in and sign-up forms need JavaScript, so it waits for hydration before it submits. React sets `__reactProps$`
 * on a node once it hydrates it. `networkidle` won't do after a client-side navigation, because
 * Chromium doesn't fire it again for the same document.
 */
async function continueWithEmail(page: Page, email: string): Promise<void> {
  const submit = page.getByRole("button", { name: "Continue with email" })
  await expect.poll(async () => submit.evaluate(button => Object.keys(button).some(key => key.startsWith("__reactProps$")))).toBe(true)
  await page.getByLabel("Email", { exact: true }).fill(email)
  await submit.click()
}

export async function signIn(page: Page, user: Credentials): Promise<void> {
  await continueWithEmail(page, user.email)
  await page.getByLabel("Password", { exact: true }).filter({ visible: true }).fill(user.password)
  await page.getByRole("button", { name: "Sign in" }).click()
}

/**
 * Returns once the home page has loaded, so a test can't abort a refresh that page started. The abort
 * loses the new cookie. The browser then resends the old one, and laneway-api refuses it.
 */
export async function signedInUser(page: Page): Promise<NewUser> {
  const user = newUser()
  await signUp(page, user)
  await markVerified(user.email)
  await page.goto("/sign-in")
  await signIn(page, user)
  await expect(page).toHaveURL("/")
  await page.waitForLoadState("networkidle")
  return user
}

export async function gotoHydrated(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: "networkidle" })
}
