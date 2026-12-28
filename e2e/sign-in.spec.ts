import type { Page } from "@playwright/test"
import type { Credentials } from "./auth"
import { seedAs } from "./api"
import { ACCESS_COOKIE, gotoHydrated, newUser, REFRESH_COOKIE, signedInUser, signIn, signUp } from "./auth"
import { emailToken, markVerified } from "./database"
import { expect, test } from "./fixtures"
import { stubGoogleStart } from "./google"

async function startSessionOutsideThePage(page: Page, { email, password }: Credentials): Promise<void> {
  const session = await page.request.post("/api/v1/auth/sign-in", {
    headers: { "x-laneway-csrf": "1" },
    data: { email, password },
  })
  expect(session.ok(), "the API sign-in failed").toBe(true)
}

test("signing in returns to the page that asked for it", async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await markVerified(user.email)

  await page.goto("/settings/profile")
  await expect(page).toHaveURL("/sign-in?returnTo=%2Fsettings%2Fprofile")
  await signIn(page, user)

  await expect(page).toHaveURL("/settings/profile")
  await expect(page.getByRole("main").getByText(user.username, { exact: true })).toBeVisible()
})

test("Google takes returnTo along, and its session forgets the email that just signed up", async ({ page }) => {
  const user = newUser()
  await signUp(page, user)
  await markVerified(user.email)
  const { returnTos } = await stubGoogleStart(page, {
    path: "/settings/profile",
    seedCallbackWrites: async () => startSessionOutsideThePage(page, user),
  })

  await page.goto("/sign-in?returnTo=%2Fsettings%2Fprofile")
  await page.getByRole("button", { name: "Continue with Google" }).click()

  await expect(page).toHaveURL("/settings/profile")
  await expect(page.getByRole("main").getByText(user.username, { exact: true })).toBeVisible()
  expect(returnTos).toEqual(["/settings/profile"])
  await expect.poll(async () => page.evaluate(() => sessionStorage.getItem("lnw:pending-signup"))).toBeNull()
})

test("turning back at Google says so on the sign-in page", async ({ page }) => {
  await stubGoogleStart(page, { path: "/sign-in?googleError=cancelled" })

  await page.goto("/sign-in")
  await page.getByRole("button", { name: "Continue with Google" }).click()

  await expect(page).toHaveURL("/sign-in?googleError=cancelled")
  await expect(page.getByText("You didn't finish with Google.")).toBeVisible()
})

test("signing in with Google takes another tab's sign-in page into the app", async ({ page, context }) => {
  const user = newUser()
  await signUp(page, user)
  await markVerified(user.email)
  await stubGoogleStart(page, {
    path: "/settings/profile",
    seedCallbackWrites: async () => startSessionOutsideThePage(page, user),
  })
  const secondTab = await context.newPage()
  await gotoHydrated(secondTab, "/sign-in?returnTo=%2Fsettings%2Femail")

  await gotoHydrated(page, "/sign-in")
  await page.getByRole("button", { name: "Continue with Google" }).click()

  await expect(page).toHaveURL("/settings/profile")
  await expect(secondTab).toHaveURL("/settings/email")
})

test("a signed-in user sees why a trip to Google failed when laneway-api sends them to sign-in", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const workspaceId = await (await seedAs(context, clientIp)).workspace("Product")

  await page.goto("/sign-in?googleError=failed")

  await expect(page).toHaveURL(`/w/${workspaceId}`)
  await expect(page.getByText("That didn't work with Google, so nothing changed. Try again.")).toBeVisible()
})

test("a verification link waits for the refresh another tab is running", async ({ page, context }) => {
  const next = newUser()
  const signUpPage = await context.newPage()
  await signUp(signUpPage, next)
  const token = await emailToken(next.email, "VerifyEmail")
  await signedInUser(page)
  const sent: string[] = []
  const refresh = Promise.withResolvers<void>()
  await context.route("**/api/v1/auth/refresh", async (route) => {
    sent.push("refresh")
    await refresh.promise
    await route.continue()
  })
  await context.route("**/api/v1/auth/verify-email", async (route) => {
    sent.push("verify-email")
    await route.continue()
  })
  await gotoHydrated(signUpPage, `/verify-email#token=${token}`)
  await context.clearCookies({ name: ACCESS_COOKIE })
  await page.goto("/settings/profile")
  await expect.poll(() => sent).toEqual(["refresh"])

  await signUpPage.getByRole("button", { name: "Verify my email" }).click()
  await expect.poll(async () => signUpPage.evaluate(async () => (await navigator.locks.query()).pending?.length)).toBe(1)
  expect(sent).toEqual(["refresh"])
  refresh.resolve()

  await expect(signUpPage).toHaveURL("/")
  await expect(page.getByRole("main").getByText(next.username, { exact: true })).toBeVisible()
  expect(sent).toEqual(["refresh", "verify-email"])
  expect(await context.cookies()).toContainEqual(expect.objectContaining({ name: REFRESH_COOKIE }))
})
