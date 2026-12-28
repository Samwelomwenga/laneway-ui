import type { Page } from "@playwright/test"
import type { GoogleSignUpPrefill } from "../src/types/api/auth"
import { Buffer } from "node:buffer"
import { randomUUID } from "node:crypto"
import { apiFailure, envelope } from "./api"
import { signedInUser } from "./auth"
import { expect, test } from "./fixtures"
import { stubGoogleSignUp } from "./google"

const PHOTO_URL = "https://lh3.googleusercontent.com/a/ada"

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")

function googleUser(): GoogleSignUpPrefill & { username: string } {
  const username = `e2e-${randomUUID().slice(0, 13)}`
  return {
    email: `${username}@example.com`,
    emailTrusted: true,
    firstName: "Ada",
    lastName: "Odhiambo",
    photoUrl: null,
    returnTo: "/settings/profile",
    username,
  }
}

async function agreeAndSignUp(page: Page): Promise<void> {
  await page.getByRole("checkbox", { name: "I agree to the Terms of Service" }).click()
  await page.getByRole("checkbox", { name: "I am 18 or older" }).click()
  await page.getByRole("button", { name: "Sign up" }).click()
}

test("a trusted Google sign-up shows the photo, suggests a username and opens returnTo", async ({ page }) => {
  await signedInUser(page)
  await page.route(PHOTO_URL, async route => route.fulfill({ contentType: "image/png", body: PIXEL }))
  const { username, ...prefill } = googleUser()
  const { bodies } = await stubGoogleSignUp(page, { ...prefill, photoUrl: PHOTO_URL }, {
    json: envelope({}),
  })

  await page.goto("/sign-up/google")

  await expect(page.locator(`img[src="${PHOTO_URL}"]`)).toBeVisible()
  await expect(page.getByLabel("Username")).toHaveValue(username)
  await expect(page.getByText("That one's free.")).toBeVisible()
  await agreeAndSignUp(page)

  await expect(page).toHaveURL("/settings/profile")
  expect(bodies).toMatchObject([
    {
      username,
      firstName: "Ada",
      lastName: "Odhiambo",
      ageConfirmed: true,
      keepPhoto: true,
    },
  ])
})

test("an untrusted Google sign-up says a link is coming and ends on check your email", async ({ page }) => {
  const { username: _, ...prefill } = googleUser()
  await stubGoogleSignUp(page, { ...prefill, emailTrusted: false }, {
    status: 202,
    json: envelope(null),
  })

  await page.goto("/sign-up/google")

  await expect(page.getByText("We'll email this address a link to confirm it's yours.")).toBeVisible()
  await agreeAndSignUp(page)

  await expect(page).toHaveURL("/check-your-email")
  await expect(page.getByText(`If ${prefill.email} is new to Laneway, we sent it a link to finish signing up.`)).toBeVisible()
})

test("a stale-terms refusal reloads the Google sign-up with Google's details", async ({ page }) => {
  const refusal = "The terms changed. Reload the page to read the current version."
  const { username: _, ...prefill } = googleUser()
  await stubGoogleSignUp(page, prefill, apiFailure(400, refusal, "staleTerms"))
  await page.goto("/sign-up/google")
  await page.getByLabel("First name").fill("Adaeze")

  await agreeAndSignUp(page)

  await expect(page.getByLabel("First name")).toHaveValue("Ada")
  await expect(page.getByRole("button", { name: "Sign up" })).toBeDisabled()
  await expect(page).toHaveURL("/sign-up/google")
})

test("the real API answers a missing Google sign-up with an offer to start again", async ({ page }) => {
  await page.goto("/sign-up/google")

  await expect(page.getByRole("heading", { level: 1, name: "Start again with Google" })).toBeVisible()
  await expect(page.getByText("Continue with Google")).toBeVisible()
})
