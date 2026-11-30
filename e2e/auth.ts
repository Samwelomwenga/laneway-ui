import type { Page } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { expect } from "./fixtures"

type NewUser = Readonly<{
  firstName: string
  lastName: string
  username: string
  email: string
  password: string
}>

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

async function gotoHydrated(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: "networkidle" })
}

export async function signUp(page: Page, user: NewUser): Promise<void> {
  await gotoHydrated(page, "/sign-up")
  await page.getByLabel("First name").fill(user.firstName)
  await page.getByLabel("Last name").fill(user.lastName)
  await page.getByLabel("Username").fill(user.username)
  await page.getByLabel("Email").fill(user.email)
  await page.getByLabel("Password", { exact: true }).fill(user.password)
  await page.getByRole("button", { name: "Sign up" }).click()
  await expect(page).toHaveURL("/check-your-email")
}

export async function signIn(page: Page, user: Pick<NewUser, "email" | "password">): Promise<void> {
  await page.getByLabel("Email").fill(user.email)
  await page.getByLabel("Password", { exact: true }).fill(user.password)
  await page.getByRole("button", { name: "Sign in" }).click()
}
