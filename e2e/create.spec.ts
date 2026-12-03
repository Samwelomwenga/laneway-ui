import type { Page } from "@playwright/test"
import { seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

function sidebar(page: Page) {
  return page.getByRole("navigation", { name: "Workspace and boards" })
}

function tiles(page: Page) {
  return page.getByRole("main").getByRole("list", { name: "Boards" }).getByRole("link")
}

function boardDialog(page: Page) {
  return page.getByRole("dialog", { name: "Create a board" })
}

test("a workspace created from the switcher lands on its empty panel, and Back doesn't reopen the form", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const alphaId = await seed.workspace("Alpha")
  await page.goto(`/w/${alphaId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Alpha" })).toBeVisible()

  await page.getByRole("button", { name: /switch workspace/ }).click()
  await page.getByRole("button", { name: "Create workspace" }).click()

  const dialog = page.getByRole("dialog", { name: "Create a workspace" })
  await expect(page).toHaveURL(`/w/${alphaId}?create=workspace`)
  await expect(dialog.getByRole("radio", { name: "Private" })).toBeChecked()
  await dialog.getByRole("textbox", { name: "Name" }).fill("Fresh")
  await dialog.getByRole("button", { name: "Create workspace" }).click()

  await expect(page).toHaveURL(/\/w\/[^/?]+$/)
  await expect(page).not.toHaveURL(new RegExp(alphaId))
  await expect(page.getByRole("heading", { level: 1, name: "Fresh" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Nothing on the shelf" })).toBeVisible()

  await page.goBack()

  await expect(page).toHaveURL(`/w/${alphaId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Alpha" })).toBeVisible()
  await expect(dialog).toHaveCount(0)
})

test("each New board button creates a board that lands on its URL and shows in the grid and the sidebar", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const buttons = [
    {
      name: "Roadmap",
      button: page.getByRole("button", { name: "Create your first board" }),
    },
    {
      name: "Bugs",
      button: page.getByRole("main").getByRole("button", { name: "New board" }),
    },
    {
      name: "Ideas",
      button: sidebar(page).getByRole("button", { name: "New board" }),
    },
  ]
  await page.goto(`/w/${workspaceId}`)

  for (const [index, { name, button }] of buttons.entries()) {
    await button.click()
    await expect(page).toHaveURL(`/w/${workspaceId}?create=board`)
    await expect(boardDialog(page).getByRole("radio", { name: "Workspace" })).toBeChecked()
    await boardDialog(page).getByRole("textbox", { name: "Name" }).fill(name)
    await boardDialog(page).getByRole("button", { name: "Create board" }).click()

    await expect(page).toHaveURL(new RegExp(`/w/${workspaceId}/b/[^/?]+$`))

    await page.goBack()

    await expect(page).toHaveURL(`/w/${workspaceId}`)
    await expect(tiles(page)).toHaveCount(index + 1)
    await expect(tiles(page).filter({ hasText: name })).toBeVisible()
    await expect(sidebar(page).getByRole("link", { name })).toBeVisible()
  }
})

test("a blank name shows a message and sends nothing", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const posts: string[] = []
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes("/boards")) {
      posts.push(request.url())
    }
  })
  await page.goto(`/w/${workspaceId}?create=board`)

  await boardDialog(page).getByRole("textbox", { name: "Name" }).fill("   ")
  await boardDialog(page).getByRole("button", { name: "Create board" }).click()

  await expect(boardDialog(page).getByText("Enter a name")).toBeVisible()
  await expect(boardDialog(page).getByRole("button", { name: "Create board" })).toBeEnabled()
  expect(posts).toEqual([])
})

test("Back closes an open dialog", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  await page.goto(`/w/${workspaceId}`)

  await page.getByRole("main").getByRole("button", { name: "New board" }).click()
  await expect(boardDialog(page)).toBeVisible()

  await page.goBack()

  await expect(page).toHaveURL(`/w/${workspaceId}`)
  await expect(boardDialog(page)).toHaveCount(0)
})

test("a server error keeps the dialog open with its values and a form-level error", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  await page.route(`**/api/v1/workspaces/${workspaceId}/boards`, async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback()
      return
    }
    await route.fulfill({
      status: 500,
      json: {
        success: false,
        message: "Boom",
        data: null,
        statusCode: 500,
        errors: null,
      },
    })
  })
  await page.goto(`/w/${workspaceId}?create=board`)

  await boardDialog(page).getByRole("textbox", { name: "Name" }).fill("Roadmap")
  await boardDialog(page).getByRole("radio", { name: "Public" }).click()
  await boardDialog(page).getByRole("button", { name: "Create board" }).click()

  await expect(boardDialog(page).getByRole("alert")).toHaveText("Something went wrong. Try again.")
  await expect(boardDialog(page).getByRole("textbox", { name: "Name" })).toHaveValue("Roadmap")
  await expect(boardDialog(page).getByRole("radio", { name: "Public" })).toBeChecked()
  await expect(page).toHaveURL(`/w/${workspaceId}?create=board`)
})

test("a workspace reached through a board ignores ?create=board", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board")
  await owner.boardMember(boardId, user.username, "Normal")

  await page.goto(`/w/${workspaceId}?create=board`)

  await expect(page).toHaveURL(`/w/${workspaceId}`)
  await expect(tiles(page)).toHaveText([/Shared board/])
  await expect(boardDialog(page)).toHaveCount(0)
})
