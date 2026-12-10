import type { Page } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

function tiles(page: Page) {
  return page.getByRole("main").getByRole("list", { name: "Boards" }).getByRole("link")
}

function switcher(page: Page) {
  return page.getByRole("button", { name: /switch workspace/ })
}

test("a workspace shows 20 boards and loads the rest on scroll", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  for (let board = 1; board <= 25; board++) {
    await seed.board(workspaceId, `Board ${String(board).padStart(2, "0")}`)
  }
  // Short enough that the scroll sentinel starts below the fold.
  await page.setViewportSize({ width: 1280, height: 360 })

  await page.goto(`/w/${workspaceId}`)

  await expect(page.getByRole("heading", { level: 1, name: "Product" })).toBeVisible()
  await expect(page.getByText("25 boards")).toBeVisible()
  await expect(tiles(page)).toHaveCount(20)
  await expect(page.getByRole("heading", { name: "Boards · 25" })).toBeVisible()

  await tiles(page).last().scrollIntoViewIfNeeded()

  await expect(tiles(page)).toHaveCount(25)
  await expect(tiles(page).last()).toHaveAttribute("href", /^\/w\/[^/]+\/b\/[^/]+$/)
})

test("each filter narrows the grid, lands in the URL, and survives a reload", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  await seed.board(workspaceId, "Roadmap")
  await seed.board(workspaceId, "Secret plans", "Private")
  await seed.board(workspaceId, "Launch site", "Public")
  await seed.archiveBoard(await seed.board(workspaceId, "Old sprint"))
  await page.goto(`/w/${workspaceId}`)
  await expect(tiles(page)).toHaveCount(3)

  await page.getByRole("button", { name: "Private" }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}?visibility=Private`)
  await expect(tiles(page)).toHaveText([/Secret plans/])
  await expect(page.getByText("1 matching board")).toBeVisible()
  await expect(page.getByRole("heading", { name: "Boards", exact: true })).toBeVisible()
  await page.reload()
  await expect(tiles(page)).toHaveText([/Secret plans/])
  await expect(page.getByRole("button", { name: "Private" })).toHaveAttribute("aria-pressed", "true")

  await page.getByRole("button", { name: "All" }).click()
  await page.getByRole("tab", { name: "Archived" }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}?archived=Only`)
  await expect(tiles(page)).toHaveText([/Old sprint\s*Archived · Workspace/])
  await page.reload()
  await expect(tiles(page)).toHaveText([/Old sprint/])
  await expect(page.getByRole("tab", { name: "Archived" })).toHaveAttribute("aria-selected", "true")

  await page.getByRole("tab", { name: "Active" }).click()
  await page.getByRole("searchbox", { name: "Search boards" }).fill("road")

  await expect(page).toHaveURL(`/w/${workspaceId}?searchTerm=road`)
  await expect(tiles(page)).toHaveText([/Roadmap/])
  await page.reload()
  await expect(tiles(page)).toHaveText([/Roadmap/])
  await expect(page.getByRole("searchbox", { name: "Search boards" })).toHaveValue("road")
})

test("a filter with no results offers to clear the filters", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  await seed.board(workspaceId, "Roadmap")
  await page.goto(`/w/${workspaceId}?searchTerm=nothing-like-it`)

  await expect(page.getByText("Nothing matches.")).toBeVisible()
  await expect(tiles(page)).toHaveCount(0)

  await page.getByRole("button", { name: "Clear filters" }).click()

  await expect(page).toHaveURL(`/w/${workspaceId}`)
  await expect(tiles(page)).toHaveText([/Roadmap/])
  await expect(page.getByRole("searchbox", { name: "Search boards" })).toHaveValue("")
})

test("the switcher lists workspaces, ticks the current one, and clears filters on a switch", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const alphaId = await seed.workspace("Alpha")
  const betaId = await seed.workspace("Beta")
  await seed.board(betaId, "Beta board")
  await page.goto(`/w/${alphaId}?visibility=Public`)

  await switcher(page).click()

  const options = page.getByRole("dialog").getByRole("listitem").getByRole("button")
  await expect(options).toHaveCount(2)
  await expect(options).toContainText(["Beta", "Alpha"])
  await expect(options.filter({ hasText: "Alpha" })).toHaveAttribute("aria-current", "true")
  await expect(options.filter({ hasText: "Beta" })).not.toHaveAttribute("aria-current")
  await expect(page.getByRole("dialog").getByRole("button", { name: "Create workspace" })).toBeVisible()

  await options.filter({ hasText: "Beta" }).click()

  await expect(page).toHaveURL(`/w/${betaId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Beta" })).toBeVisible()
  await expect(tiles(page)).toHaveText([/Beta board/])
  await expect(switcher(page)).toContainText("Beta")
})

test("a workspace reached through a board is marked and has no New board", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board")
  await owner.boardMember(boardId, user.username, "Normal")

  await page.goto(`/w/${workspaceId}`)

  await expect(tiles(page)).toHaveText([/Shared board/])
  await expect(page.getByRole("button", { name: "New board" })).toHaveCount(0)
  await switcher(page).click()
  await expect(page.getByRole("dialog").getByRole("button", { name: /Partner/ })).toContainText("On a board only")
})

test("an empty workspace shows the empty panel", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Fresh")

  await page.goto(`/w/${workspaceId}`)

  await expect(page.getByText("Nothing on the shelf")).toBeVisible()
  await expect(page.getByRole("button", { name: "Create your first board" })).toBeVisible()
  await expect(page.getByRole("main").getByRole("button", { name: "New board" })).toBeVisible()
})

test("an unknown workspace id shows the not-found message", async ({ page }) => {
  await signedInUser(page)

  await page.goto(`/w/${randomUUID()}`)

  await expect(page.getByRole("heading", { name: "This workspace doesn't exist, or you can't see it." })).toBeVisible()
  await expect(page.getByRole("button", { name: "Go to your boards" })).toHaveAttribute("href", "/")
})

test("home makes one request each for workspaces, boards, abilities, and members on load", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  await seed.board(workspaceId, "Roadmap")
  const home = await context.newPage()
  const requests: string[] = []
  home.on("request", (request) => {
    const { pathname } = new URL(request.url())
    // The user menu's profile read belongs to the app shell, not to home.
    if (pathname.startsWith("/api/v1/") && pathname !== "/api/v1/profile") {
      requests.push(pathname)
    }
  })

  await home.goto(`/w/${workspaceId}`, { waitUntil: "networkidle" })

  await expect(tiles(home)).toHaveText([/Roadmap/])
  expect(requests.toSorted((a, b) => a.localeCompare(b))).toEqual([
    "/api/v1/workspaces",
    `/api/v1/workspaces/${workspaceId}/abilities`,
    `/api/v1/workspaces/${workspaceId}/boards`,
    `/api/v1/workspaces/${workspaceId}/members`,
  ])
})

test("at 320px the filter row stacks and the grid has 2 columns", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  for (const name of ["Roadmap", "Bugs", "Ideas"]) {
    await seed.board(workspaceId, name)
  }
  await page.setViewportSize({ width: 320, height: 640 })

  await page.goto(`/w/${workspaceId}`)
  await expect(tiles(page)).toHaveCount(3)

  const tabs = await page.getByRole("tablist", { name: "Archived" }).boundingBox()
  const search = await page.getByRole("searchbox", { name: "Search boards" }).boundingBox()
  expect(search?.y).toBeGreaterThanOrEqual((tabs?.y ?? 0) + (tabs?.height ?? 0))

  const [first, second, third] = await Promise.all([0, 1, 2].map(async index => tiles(page).nth(index).boundingBox()))
  expect(second?.y).toBe(first?.y)
  expect(second?.x).toBeGreaterThan(first?.x ?? 0)
  expect(third?.x).toBe(first?.x)
  expect(third?.y).toBeGreaterThan(first?.y ?? 0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
