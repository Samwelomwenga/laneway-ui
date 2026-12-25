import { signOutEverywhere } from "./api"
import { ACCESS_COOKIE, gotoHydrated, REFRESH_COOKIE, signedInUser, signIn } from "./auth"
import { expect, test } from "./fixtures"

test("signing out sends a second tab to sign-in", async ({ page, context }) => {
  const user = await signedInUser(page)
  const secondTab = await context.newPage()
  await gotoHydrated(secondTab, "/")

  await page.getByRole("button", { name: `${user.firstName} ${user.lastName}` }).click()
  await page.getByRole("menuitem", { name: "Sign out" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Sign out" }).click()

  await expect(page).toHaveURL("/signed-out")
  await expect(secondTab).toHaveURL("/sign-in?returnTo=%2F")
  await expect(secondTab.getByText("You're signed out.")).toBeVisible()
})

test("an expired access cookie refreshes without a trip to sign-in", async ({ page, context }) => {
  const user = await signedInUser(page)
  await context.clearCookies({ name: ACCESS_COOKIE })

  await page.goto("/settings/profile")

  await expect(page).toHaveURL("/settings/profile")
  await expect(page.getByRole("main").getByText(user.username, { exact: true })).toBeVisible()
  expect(await context.cookies()).toContainEqual(expect.objectContaining({ name: ACCESS_COOKIE }))
})

test("two tabs that lose the access cookie share one refresh", async ({ page, context }) => {
  const user = await signedInUser(page)
  const secondTab = await context.newPage()
  let refreshes = 0
  context.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/v1/auth/refresh") {
      refreshes += 1
    }
  })
  await context.clearCookies({ name: ACCESS_COOKIE })

  await Promise.all([
    page.goto("/settings/profile"),
    secondTab.goto("/settings/profile"),
  ])

  for (const tab of [page, secondTab]) {
    await expect(tab).toHaveURL("/settings/profile")
    await expect(tab.getByRole("main").getByText(user.username, { exact: true })).toBeVisible()
  }
  expect(refreshes).toBe(1)
})

test("a session ended elsewhere lands on the ended notice", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  await signOutEverywhere(user, clientIp)
  await context.clearCookies({ name: ACCESS_COOKIE })

  await page.goto("/settings/profile")

  await expect(page).toHaveURL("/sign-in?returnTo=%2Fsettings%2Fprofile")
  await expect(page.getByText("Your session ended.")).toBeVisible()
})

test("a write that gets a 401 names the lost change once the same user signs back in", async ({ page, context }) => {
  const user = await signedInUser(page)
  const newEmail = `new-${user.email}`
  await gotoHydrated(page, "/settings/email")
  await page.getByLabel("New email").fill(newEmail)
  await page.getByLabel("Password", { exact: true }).fill(user.password)
  await context.clearCookies({ name: ACCESS_COOKIE })
  await context.clearCookies({ name: REFRESH_COOKIE })

  await page.getByRole("button", { name: "Send confirmation link" }).click()

  await expect(page).toHaveURL("/sign-in?returnTo=%2Fsettings%2Femail")
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible()
  await expect(page.getByText("This change didn't save:")).toBeHidden()

  await signIn(page, user)

  await expect(page).toHaveURL("/settings/email")
  await expect(page.getByText("This change didn't save:")).toBeVisible()
  await expect(page.getByRole("listitem").filter({ hasText: `Change your email to ${newEmail}` })).toBeVisible()
})
