import type { BrowserContext, Page } from "@playwright/test"
import { apiFailure, seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { inviteUnsubscribeToken } from "./database"
import { expect, test } from "./fixtures"

function peopleView(page: Page) {
  return page.getByRole("dialog", { name: "People" })
}

async function openMembers(page: Page) {
  await page.getByRole("button", { name: /^Board members/ }).click()
  return peopleView(page)
}

function memberRow(page: Page, username: string) {
  return peopleView(page).getByRole("listitem").filter({ hasText: `@${username}` })
}

function roleGroup(page: Page, groupName: string) {
  return peopleView(page).getByRole("region", {
    name: new RegExp(`^${groupName}`),
  })
}

async function seedBoard(page: Page, context: BrowserContext, clientIp: string) {
  const user = await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  return { user, boardId, workspaceId }
}

test("the board menu drills into People, and Back returns", async ({ page, context, clientIp }) => {
  const { user, workspaceId, boardId } = await seedBoard(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await page.getByRole("button", { name: "Board menu" }).click()
  const menu = page.getByRole("dialog", { name: "Board menu" })
  await expect(page).toHaveURL(/[?&]panel=menu/)
  await menu.getByRole("button", { name: "People" }).click()

  await expect(peopleView(page).getByText(`@${user.username}`)).toBeVisible()
  await expect(page).toHaveURL(/[?&]panel=people/)
  await peopleView(page).getByRole("button", { name: "Back to the board menu" }).click()
  await expect(menu.getByRole("button", { name: "People" })).toBeVisible()
  await expect(page).toHaveURL(/[?&]panel=menu/)
})

test("Share and the member stack open People directly", async ({ page, context, clientIp }) => {
  const { user, workspaceId, boardId } = await seedBoard(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await page.getByRole("button", { name: "Share" }).click()
  await expect(peopleView(page).getByText(`@${user.username}`)).toBeVisible()
  await peopleView(page).getByRole("button", { name: "Close" }).click()
  await expect(peopleView(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(/panel=/)

  await openMembers(page)
  await expect(peopleView(page).getByText(`@${user.username}`)).toBeVisible()
})

test("a reload with ?panel=people reopens the panel, and Escape closes it", async ({ page, context, clientIp }) => {
  const { user, workspaceId, boardId } = await seedBoard(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await page.getByRole("button", { name: "Share" }).click()
  await expect(page).toHaveURL(/[?&]panel=people/)
  await page.reload()
  await expect(peopleView(page).getByText(`@${user.username}`)).toBeVisible()

  await page.keyboard.press("Escape")
  await expect(peopleView(page)).toHaveCount(0)
  await expect(page).not.toHaveURL(/panel=/)
})

test("an admin changes a member's role and removes another", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const promoted = newUser()
  const removed = newUser()
  await seedAsNewUser(promoted, clientIp)
  await seedAsNewUser(removed, clientIp)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  await seed.boardMember(boardId, promoted.username, "Normal")
  await seed.boardMember(boardId, removed.username, "Normal")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const panel = await openMembers(page)
  await memberRow(page, promoted.username).getByRole("button", { name: /^Change role/ }).click()
  const changed = page.waitForResponse(response => response.request().method() === "PUT" && response.url().includes("/members/"))
  await panel.getByRole("radio", { name: /^Observer/ }).click()
  expect((await changed).ok()).toBe(true)
  await expect(roleGroup(page, "Observers").getByText(`@${promoted.username}`)).toBeVisible()

  await memberRow(page, removed.username).getByRole("button", { name: /^Change role/ }).click()
  const deleted = page.waitForResponse(response => response.request().method() === "DELETE")
  await panel.getByRole("button", { name: /^Remove from board/ }).click()
  expect((await deleted).ok()).toBe(true)
  await expect(panel.getByText(`@${removed.username}`)).toHaveCount(0)

  await page.reload()
  await openMembers(page)
  await expect(roleGroup(page, "Observers").getByText(`@${promoted.username}`)).toBeVisible()
  await expect(page.getByText(`@${removed.username}`)).toHaveCount(0)
})

test("a normal member sees Leave and no role menu, and leaving lands on home", async ({ page, context, browser, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const memberContext = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": clientIp },
  })
  const memberPage = await memberContext.newPage()
  const member = await signedInUser(memberPage)
  await seed.workspaceMember(workspaceId, member.username)
  await seed.boardMember(boardId, member.username, "Normal")

  await memberPage.goto(`/w/${workspaceId}/b/${boardId}`)
  const panel = await openMembers(memberPage)
  await expect(panel.getByRole("button", { name: /^Change role/ })).toHaveCount(0)
  await panel.getByRole("button", { name: "Leave board" }).click()

  await expect(memberPage).toHaveURL(`/w/${workspaceId}`)
  await expect(memberPage.getByRole("heading", { level: 1, name: "Product" })).toBeVisible()
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(await openMembers(page)).not.toContainText(`@${member.username}`)
  await memberContext.close()
})

test("the last admin can't demote themselves", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  const other = newUser()
  await seedAsNewUser(other, clientIp)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  await seed.boardMember(boardId, other.username, "Normal")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const panel = await openMembers(page)
  await memberRow(page, user.username).getByRole("button", { name: /^Change role/ }).click()

  await expect(panel.getByRole("radio", { name: /^Normal/ })).toBeDisabled()
  await expect(panel.getByText("Make someone else an admin first. A board always needs one.")).toBeVisible()
})

test("a refused demotion with more members to load rolls back and shows the reason", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  const other = newUser()
  await seedAsNewUser(other, clientIp)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  await seed.boardMember(boardId, other.username, "Normal")
  await page.route(`**/api/v1/boards/${boardId}/members?**`, async (route) => {
    const response = await route.fetch()
    const body = await response.json() as { pagination: { hasNextPage: boolean } }
    body.pagination.hasNextPage = true
    await route.fulfill({ response, json: body })
  })
  await page.route(`**/api/v1/boards/${boardId}/members/*`, async route => route.request().method() === "PUT"
    ? route.fulfill(apiFailure(409, "Make another member an admin first.", "lastAdmin"))
    : route.fallback())

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const panel = await openMembers(page)
  await memberRow(page, user.username).getByRole("button", { name: /^Change role/ }).click()
  const membersRefetch = page.waitForRequest(request => request.method() === "GET" && request.url().includes(`/boards/${boardId}/members?`))
  const boardRefetch = page.waitForRequest(request => request.method() === "GET" && request.url().endsWith(`/boards/${boardId}`))
  await panel.getByRole("radio", { name: /^Normal/ }).click()

  await expect(panel.getByRole("alert")).toHaveText("Make another member an admin first.")
  await expect(roleGroup(page, "Admins").getByText(`@${user.username}`)).toBeVisible()
  await expect(memberRow(page, user.username).getByRole("radio", { name: /^Admin/ })).toBeChecked()
  await membersRefetch
  await boardRefetch
})

test("an observer sees a read-only panel", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  await owner.boardMember(boardId, user.username, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const panel = await openMembers(page)

  await expect(panel.getByText(`@${user.username}`)).toBeVisible()
  await expect(panel.getByRole("button", { name: /^Change role/ })).toHaveCount(0)
  await expect(panel.getByRole("button", { name: /Leave board|Remove from board/ })).toHaveCount(0)
})

test("an invite email's unsubscribe link stops invite emails", async ({ page, context, clientIp }) => {
  const { boardId } = await seedBoard(page, context, clientIp)
  const invitee = newUser()
  const seed = await seedAs(context, clientIp)
  await seed.inviteToBoard(boardId, invitee.email)
  const token = await inviteUnsubscribeToken(invitee.email)
  await context.clearCookies()

  await page.goto(`/unsubscribe-invites#token=${token}`)
  await page.getByRole("button", { name: "Stop invite emails" }).click()

  await expect(page.getByRole("heading", { name: "Invite emails stopped" })).toBeVisible()
  await expect(page.getByText("You won't get invite emails from Laneway anymore. Invites already sent still work.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveAttribute("href", "/sign-in")
})

test("an unsubscribe link with a bad token shows the API's message", async ({ page }) => {
  await page.goto("/unsubscribe-invites#token=bad")
  await page.getByRole("button", { name: "Stop invite emails" }).click()

  await expect(page.getByText("This link is invalid.")).toBeVisible()
})

test("the unsubscribe page without its fragment asks for the email link again", async ({ page }) => {
  await page.goto("/unsubscribe-invites")

  await expect(page.getByRole("heading", { name: "Open the link from your email again" })).toBeVisible()
})
