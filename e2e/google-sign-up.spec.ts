import type { Page } from "@playwright/test"
import type { GoogleSignUpPrefill } from "../src/types/api/auth"
import { randomUUID } from "node:crypto"
import { apiFailure, envelope } from "./api"
import { signedInUser } from "./auth"
import { expect, test } from "./fixtures"
import { GOOGLE_PHOTO_URL, stubGooglePhoto, stubGoogleSignUp, stubGoogleStart } from "./google"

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

async function openInviteWithGoogle(page: Page, invited: string, picked: GoogleSignUpPrefill): Promise<void> {
  await stubGoogleStart(page, { path: "/sign-up/google" })
  await stubGoogleSignUp(page, picked, {
    status: 202,
    json: envelope(null),
  })
  await page.goto(`/sign-up#email=${encodeURIComponent(invited)}`)
  await expect(page.getByRole("heading", { level: 1, name: "Join your team on Laneway" })).toBeVisible()
  await page.getByText("Continue with Google").click()
  await expect(page).toHaveURL("/sign-up/google")
}

test("a trusted Google sign-up shows the photo, suggests a username and opens returnTo", async ({ page }) => {
  await signedInUser(page)
  await stubGooglePhoto(page)
  const { username, ...prefill } = googleUser()
  const { bodies } = await stubGoogleSignUp(page, { ...prefill, photoUrl: GOOGLE_PHOTO_URL }, {
    json: envelope({}),
  })

  await page.goto("/sign-up/google")

  await expect(page.locator(`img[src="${GOOGLE_PHOTO_URL}"]`)).toBeVisible()
  await expect(page.getByLabel("Username")).toHaveValue(username)
  await expect(page.getByText("That one's free.")).toBeVisible()
  await agreeAndSignUp(page)

  await expect(page).toHaveURL("/settings/profile")
  expect(bodies).toMatchObject([
    {
      email: prefill.email,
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

test("an invite opened with its own Google email goes straight to Almost done", async ({ page }) => {
  const { username: _, ...prefill } = googleUser()

  await openInviteWithGoogle(page, prefill.email, { ...prefill, emailTrusted: false })

  await expect(page.getByRole("heading", { level: 1, name: "Almost done" })).toBeVisible()
  await expect(page.getByText("Your invite goes through once you open it.")).toBeVisible()
})

test("an invite opened with another Google email offers a password with the invited address", async ({ page }) => {
  const { username: _, ...prefill } = googleUser()
  await openInviteWithGoogle(page, "invited+work@example.com", prefill)
  await expect(page.getByRole("heading", { level: 1, name: "That's a different address" })).toBeVisible()

  await page.getByText("Use a password with invited+work@example.com").click()

  await expect(page.getByRole("heading", { level: 1, name: "Join your team on Laneway" })).toBeVisible()
  await expect(page.getByLabel("Email")).toHaveValue("invited+work@example.com")
})

test("carrying on without the invite finishes the sign-up, and a reload doesn't ask again", async ({ page }) => {
  const { username: _, ...prefill } = googleUser()
  await openInviteWithGoogle(page, "invited@example.com", prefill)

  await page.getByRole("button", { name: "Carry on without the invite" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Almost done" })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel("First name")).toHaveValue("Ada")
  await agreeAndSignUp(page)

  await expect(page).toHaveURL("/check-your-email")
})

test("a sign-up another tab replaced shows the account picked there", async ({ page }) => {
  const { username: _, ...prefill } = googleUser()
  const picked = {
    ...googleUser(),
    firstName: "Grace",
  }
  await stubGoogleSignUp(page, prefill)
  await page.goto("/sign-up/google")
  await expect(page.getByText(prefill.email)).toBeVisible()
  await stubGoogleSignUp(page, picked, apiFailure(409, "Reload the page.", "googleSignUpReplaced"))

  await agreeAndSignUp(page)

  await expect(page.getByText(picked.email)).toBeVisible()
  await expect(page.getByLabel("First name")).toHaveValue("Grace")
  await expect(page.getByLabel("Username")).toHaveValue(picked.username)
  await expect(page.getByRole("button", { name: "Sign up" })).toBeDisabled()
})

test("the real API takes the form, and misses only the sign-up cookie", async ({ page }) => {
  const { username: _, ...prefill } = googleUser()
  await stubGoogleSignUp(page, prefill)
  await page.goto("/sign-up/google")

  await agreeAndSignUp(page)

  await expect(page.getByRole("heading", { level: 1, name: "Start again with Google" })).toBeVisible()
})

test("the real API answers a missing Google sign-up with an offer to start again", async ({ page }) => {
  await page.goto("/sign-up/google")

  await expect(page.getByRole("heading", { level: 1, name: "Start again with Google" })).toBeVisible()
  await expect(page.getByText("Continue with Google")).toBeVisible()
})
