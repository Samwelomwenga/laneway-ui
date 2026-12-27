import type { Page } from "@playwright/test"
import { leaveLaneway, seedAs, seedAsNewUser } from "./api"
import { gotoHydrated, newUser, signedInUser, signIn } from "./auth"
import { downloadFromOpenForm } from "./data-export"
import { inTwoWeeks } from "./dates"
import { expect, test } from "./fixtures"

function pendingScreen(page: Page, date: string) {
  return page.getByRole("heading", { level: 1, name: `Your account will be deleted on ${date}` })
}

test("Leave Laneway names what goes and what blocks it, then starts a pending deletion", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  await seed.workspace("Solo")
  const designId = await seed.workspace("Design")
  const teammate = newUser()
  await seedAsNewUser(teammate, clientIp)
  const { userId: teammateId } = await seed.workspaceMember(designId, teammate.username)
  const date = inTwoWeeks()

  await gotoHydrated(page, "/settings/leave")
  const goingToo = page.getByRole("region", { name: "Workspaces that get deleted too" }).getByRole("listitem")
  await expect(page.getByText(`If you leave, your account will be deleted on ${date}.`)).toBeVisible()
  await expect(goingToo).toHaveText(["Solo"])
  await expect(page.getByText("You're the only admin of Design. Make someone else an admin there first.")).toBeVisible()
  await expect(page.getByLabel("Password", { exact: true })).toBeDisabled()

  await page.getByRole("button", { name: "Download your data first" }).click()
  await downloadFromOpenForm(page, user.password)

  await seed.removeWorkspaceMember(designId, teammateId)
  await gotoHydrated(page, "/settings/leave")
  await expect(goingToo).toHaveText(["Design", "Solo"])
  await page.getByRole("checkbox", { name: `I understand my account is deleted on ${date} unless I sign in and cancel.` }).click()
  await page.getByLabel("Password", { exact: true }).fill(user.password)
  await page.getByRole("button", { name: "Leave Laneway" }).click()
  await expect(page).toHaveURL("/left")

  await page.goto("/sign-in")
  await signIn(page, user)
  await expect(pendingScreen(page, date)).toBeVisible()
})

test("a user pending deletion shows as such to others, and can only cancel, download their data, or sign out", async ({ page, browser, clientIp }) => {
  const user = await signedInUser(page)
  const teammate = newUser()
  const seed = await seedAsNewUser(teammate, clientIp)
  const workspaceId = await seed.workspace("Studio")
  await seed.workspaceMember(workspaceId, user.username)
  await leaveLaneway(user, clientIp)

  const teammateContext = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": clientIp },
  })
  const teammatePage = await teammateContext.newPage()
  await teammatePage.goto("/sign-in")
  await signIn(teammatePage, teammate)
  await expect(teammatePage).not.toHaveURL(/sign-in/)
  await teammatePage.goto(`/w/${workspaceId}/settings/members`)
  const members = teammatePage.getByRole("list", { name: "Workspace members" }).getByRole("listitem")
  await expect(members.filter({ hasText: `@${user.username}` })).toContainText("Pending deletion")
  await expect(members.filter({ hasText: `@${teammate.username}` })).not.toContainText("Pending deletion")
  await teammateContext.close()

  await page.goto("/sign-in")
  await signIn(page, user)
  const pending = pendingScreen(page, inTwoWeeks())
  await expect(pending).toBeVisible()
  await gotoHydrated(page, "/settings/profile")
  await expect(pending).toBeVisible()
  await expect(page.getByRole("button")).toHaveText(["Cancel deletion", "Download your data", "Sign out"])
  await expect(page.getByRole("link")).toHaveCount(0)

  await page.getByRole("button", { name: "Download your data" }).click()
  await downloadFromOpenForm(page, user.password)

  await page.getByRole("button", { name: "Cancel deletion" }).click()
  await expect(page.getByRole("navigation", { name: "Settings" })).toBeVisible()
  await page.goto("/")
  await expect(page.getByRole("button", { name: "Ada Tester" })).toBeVisible()
  await expect(pending).toBeHidden()
})
