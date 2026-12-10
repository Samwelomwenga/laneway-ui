import type { BrowserContext, Page } from "@playwright/test"
import { seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

function settingsNav(page: Page) {
  return page.getByRole("navigation", { name: "Workspace settings" })
}

async function seedWorkspace(page: Page, context: BrowserContext, clientIp: string) {
  const user = await signedInUser(page)
  const other = newUser()
  await seedAsNewUser(other, clientIp)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  await seed.board(workspaceId, "Roadmap")
  await seed.workspaceMember(workspaceId, other.username)
  return { user, other, workspaceId }
}

test("the sidebar's Members link opens Members, and the nav count matches", async ({ page, context, clientIp }) => {
  const { user, other, workspaceId } = await seedWorkspace(page, context, clientIp)

  await page.goto(`/w/${workspaceId}`)
  const group = page.getByRole("region", { name: "Workspace" })
  await group.getByRole("link", { name: /^Members/ }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}/settings/members`)
  await expect(page.getByRole("heading", { level: 1, name: "Product" })).toBeVisible()
  await expect(settingsNav(page).getByRole("link", { name: /^Members/ })).toHaveText("Members2")
  const members = page.getByRole("list", { name: "Workspace members" })
  await expect(members.getByRole("listitem").filter({ hasText: `@${user.username}` })).toContainText("Admin")
  await expect(members.getByRole("listitem").filter({ hasText: `@${other.username}` })).toContainText("Normal")
})

test("the home member stack opens Members", async ({ page, context, clientIp }) => {
  const { other, workspaceId } = await seedWorkspace(page, context, clientIp)

  await page.goto(`/w/${workspaceId}`)
  await page.getByRole("button", { name: "Workspace members, 2" }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}/settings/members`)
  await expect(page.getByRole("list", { name: "Workspace members" })).toContainText(`@${other.username}`)
})

test("a board-only user sees no Workspace group or stack, and the URL shows the edge", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board")
  await owner.boardMember(boardId, user.username, "Normal")

  await page.goto(`/w/${workspaceId}`)
  await expect(page.getByRole("heading", { name: /^Boards/ })).toBeVisible()
  await expect(page.getByRole("region", { name: "Workspace" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /^Workspace members/ })).toHaveCount(0)

  await page.goto(`/w/${workspaceId}/settings/members`)
  await expect(page.getByRole("heading", { level: 1, name: "Only workspace members see this page." })).toBeVisible()
  await expect(page.getByRole("button", { name: "Go to your boards" })).toHaveAttribute("href", "/")
})

test.describe("at phone width", () => {
  test.use({
    viewport: { width: 390, height: 844 },
  })

  test("the index lists the sections, and Members opens with a back button", async ({ page, context, clientIp }) => {
    const { other, workspaceId } = await seedWorkspace(page, context, clientIp)

    await page.goto(`/w/${workspaceId}/settings`)
    await expect(settingsNav(page).getByRole("link", { name: /^General/ })).toBeVisible()
    await settingsNav(page).getByRole("link", { name: /^Members/ }).click()

    await expect(page).toHaveURL(`/w/${workspaceId}/settings/members`)
    await expect(page.getByRole("list", { name: "Workspace members" })).toContainText(`@${other.username}`)
    await expect(settingsNav(page)).toBeHidden()
    await page.getByRole("button", { name: "Workspace settings" }).click()
    await expect(page).toHaveURL(`/w/${workspaceId}/settings`)
    await expect(settingsNav(page)).toBeVisible()
  })
})

test("at desktop width the index opens General", async ({ page, context, clientIp }) => {
  const { workspaceId } = await seedWorkspace(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/settings`)

  await expect(page).toHaveURL(`/w/${workspaceId}/settings/general`)
  await expect(page.getByRole("heading", { level: 2, name: "General" })).toBeVisible()
  await expect(page.getByRole("definition").filter({ hasText: /^Private/ })).toBeVisible()
})
