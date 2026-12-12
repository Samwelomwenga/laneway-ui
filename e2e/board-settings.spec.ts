import type { BrowserContext, Page } from "@playwright/test"
import { seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

const DESCRIPTION = "Plans for the next two quarters"

async function seedBoard(page: Page, context: BrowserContext, clientIp: string) {
  const user = await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap", "Workspace", DESCRIPTION)
  return { user, seed, workspaceId, boardId }
}

async function seedSharedBoard(page: Page, clientIp: string, role: "Normal" | "Observer") {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private", DESCRIPTION)
  await owner.boardMember(boardId, user.username, role)
  return { workspaceId, boardId }
}

async function boardSaved(page: Page, boardId: string, path = "") {
  return page.waitForResponse(response =>
    response.request().method() === "PUT" && new URL(response.url()).pathname.endsWith(`/boards/${boardId}${path}`))
}

function view(page: Page, title: string) {
  return page.getByRole("dialog", { name: title })
}

async function openFromMenu(page: Page, row: string) {
  await page.getByRole("button", { name: "Board menu" }).click()
  await view(page, "Board menu").getByRole("button", { name: row }).click()
  return view(page, row)
}

test("a rename in the header survives a reload and keeps the description", async ({ page, context, clientIp }) => {
  const { workspaceId, boardId } = await seedBoard(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await page.getByRole("button", { name: /rename the board/ }).click()
  const input = page.getByRole("textbox", { name: "Board name" })
  await expect(input).toBeFocused()
  await input.fill("Launch plan")
  const saved = boardSaved(page, boardId)
  await input.press("Enter")
  await expect(page.getByRole("heading", { level: 1, name: "Launch plan" })).toBeAttached()
  expect((await saved).ok()).toBe(true)

  await page.reload()
  await expect(page.getByRole("heading", { level: 1, name: "Launch plan" })).toBeAttached()
  const about = await openFromMenu(page, "About this board")
  await expect(about.getByRole("textbox", { name: "Description" })).toHaveValue(DESCRIPTION)
})

test("an empty name stays in the input, and Escape cancels", async ({ page, context, clientIp }) => {
  const { workspaceId, boardId } = await seedBoard(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await page.getByRole("button", { name: /rename the board/ }).click()
  const input = page.getByRole("textbox", { name: "Board name" })
  await input.fill("   ")
  await input.press("Enter")
  await expect(page.getByText("Name the board.")).toBeVisible()
  await expect(input).toBeVisible()

  await input.press("Escape")
  await expect(input).toHaveCount(0)
  await expect(page.getByRole("button", { name: /^Roadmap, rename the board/ })).toBeFocused()
})

test("a description edited in About this board survives a reload", async ({ page, context, clientIp }) => {
  const { workspaceId, boardId } = await seedBoard(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const about = await openFromMenu(page, "About this board")
  await expect(about.getByText("Product")).toBeVisible()
  const description = about.getByRole("textbox", { name: "Description" })
  await description.fill("Ship the beta by March")
  const saved = boardSaved(page, boardId)
  await about.getByRole("button", { name: "Save" }).click()
  expect((await saved).ok()).toBe(true)
  await expect(about.getByRole("button", { name: "Save" })).toHaveCount(0)

  await page.reload()
  await expect(view(page, "About this board").getByRole("textbox", { name: "Description" })).toHaveValue("Ship the beta by March")
  await expect(page.getByRole("heading", { level: 1, name: "Roadmap" })).toBeAttached()
})

test("an admin changes visibility and commenting, and both survive a reload", async ({ page, context, clientIp }) => {
  const { workspaceId, boardId } = await seedBoard(page, context, clientIp)

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const settings = await openFromMenu(page, "Settings")
  await settings.getByRole("radio", { name: /^Private/ }).click()
  await settings.getByLabel("Who can comment").click()
  await page.getByRole("option", { name: "Nobody" }).click()
  const saved = boardSaved(page, boardId, "/settings")
  await settings.getByRole("button", { name: "Save" }).click()
  expect((await saved).ok()).toBe(true)
  await expect(page.getByText("Saved the settings.")).toBeVisible()

  await page.reload()
  const reloaded = view(page, "Settings")
  await expect(reloaded.getByRole("radio", { name: /^Private/ })).toBeChecked()
  await expect(reloaded.getByLabel("Who can comment")).toHaveText("Nobody")
  await expect(reloaded.getByRole("button", { name: "Save" })).toBeDisabled()
})

test("a normal member sees the settings disabled, with the API's reason", async ({ page, clientIp }) => {
  const { workspaceId, boardId } = await seedSharedBoard(page, clientIp, "Normal")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const settings = await openFromMenu(page, "Settings")
  await expect(settings.getByText("Only a board admin can do this. Ask one to do it for you.")).toBeVisible()
  await expect(settings.getByRole("radio", { name: /^Private/ })).toBeDisabled()
  await expect(settings.getByLabel("Who can comment")).toBeDisabled()
  await expect(settings.getByRole("button", { name: "Save" })).toHaveCount(0)
})

test("an observer sees the name and the description as plain text", async ({ page, clientIp }) => {
  const { workspaceId, boardId } = await seedSharedBoard(page, clientIp, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Shared board" })).toBeVisible()
  await expect(page.getByRole("button", { name: /rename the board/ })).toHaveCount(0)

  const about = await openFromMenu(page, "About this board")
  await expect(about.getByText(DESCRIPTION)).toBeVisible()
  await expect(about.getByRole("textbox")).toHaveCount(0)
})

function banner(page: Page) {
  return page.getByRole("note").filter({ hasText: "This board is archived." })
}

test("archiving the board shows the banner and hides add-card, and Restore removes it", async ({ page, context, clientIp }) => {
  const { seed, workspaceId, boardId } = await seedBoard(page, context, clientIp)
  await seed.list(boardId, "To do")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(page.getByRole("button", { name: "Add a card" })).toBeVisible()
  const archive = await openFromMenu(page, "Archive board")
  await archive.getByRole("button", { name: "Archive", exact: true }).click()

  await expect(banner(page)).toBeVisible()
  await expect(view(page, "Archive board")).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Add a card" })).toHaveCount(0)

  await page.reload()
  await expect(banner(page)).toBeVisible()
  await banner(page).getByRole("button", { name: "Restore" }).click()
  await expect(banner(page)).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Add a card" })).toBeVisible()
})

test("deleting an archived board asks first, then lands on home without it", async ({ page, context, clientIp }) => {
  const { seed, workspaceId, boardId } = await seedBoard(page, context, clientIp)
  await seed.board(workspaceId, "Backlog")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const archive = await openFromMenu(page, "Archive board")
  await archive.getByRole("button", { name: "Archive", exact: true }).click()
  await expect(banner(page)).toBeVisible()
  const lifecycle = await openFromMenu(page, "Restore or delete board")
  await lifecycle.getByRole("button", { name: "Delete board" }).click()
  await expect(lifecycle.getByText("Delete Roadmap and everything on it? This can't be undone.")).toBeVisible()
  await lifecycle.getByRole("button", { name: "Cancel" }).click()
  await expect(lifecycle.getByText(/This can't be undone/)).toHaveCount(0)

  await lifecycle.getByRole("button", { name: "Delete board" }).click()
  await lifecycle.getByRole("button", { name: "Delete", exact: true }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}`)
  await expect(page.getByText("Deleted Roadmap.")).toBeVisible()
  const boards = page.getByRole("main").getByRole("list", { name: "Boards" }).getByRole("link")
  await expect(boards).toHaveText([/Backlog/])
  await page.getByRole("tab", { name: "Archived" }).click()
  await expect(boards).toHaveCount(0)
})

test("moving the board takes it to the other workspace's home", async ({ page, context, clientIp }) => {
  const { seed, workspaceId, boardId } = await seedBoard(page, context, clientIp)
  const designId = await seed.workspace("Design")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const move = await openFromMenu(page, "Move board")
  await expect(move.getByText(/^Members, lists, cards, and labels move with the board\./)).toBeVisible()
  await move.getByRole("radio", { name: "Design" }).click()
  await move.getByRole("button", { name: "Move board" }).click()

  await expect(page).toHaveURL(`/w/${designId}/b/${boardId}`)
  await expect(page.getByText("Moved to Design.")).toBeVisible()
  await expect(page.getByRole("heading", { level: 1, name: "Roadmap" })).toBeAttached()

  const boards = page.getByRole("main").getByRole("list", { name: "Boards" }).getByRole("link")
  await page.goto(`/w/${designId}`)
  await expect(boards).toHaveText([/Roadmap/])
  await page.goto(`/w/${workspaceId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Product" })).toBeVisible()
  await expect(boards).toHaveCount(0)
})

test("a workspace where the user is only on a board shows disabled, with the API's reason", async ({ page, context, clientIp }) => {
  const { user, workspaceId, boardId } = await seedBoard(page, context, clientIp)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const partnerId = await owner.workspace("Partner")
  await owner.boardMember(await owner.board(partnerId, "Shared board", "Private"), user.username, "Normal")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  const move = await openFromMenu(page, "Move board")
  const partner = move.getByRole("radio", { name: /^Partner/ })
  await partner.click()
  await expect(move.getByText("Join this workspace to do this.")).toBeVisible()
  await expect(partner).toBeDisabled()
  await expect(move.getByRole("button", { name: "Move board" })).toBeDisabled()
})
