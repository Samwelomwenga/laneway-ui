import type { Page } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { apiFailure, seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

function list(page: Page, name: string) {
  return page.getByRole("main").getByRole("region", {
    name: new RegExp(`^${name} ,`),
  })
}

function cards(page: Page, listName: string) {
  return list(page, listName).locator("[data-slot=kanban-item]")
}

test("a seeded board shows its lists and cards in position order", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const todo = await seed.list(boardId, "To do")
  const done = await seed.list(boardId, "Done")
  const bug = await seed.label(boardId, { name: "Bug", color: "Red" })
  const ui = await seed.label(boardId, { color: "Sky" })
  await seed.card(todo, {
    title: "Fix the login loop",
    labelIds: [bug, ui],
    dueDate: "2020-03-10T12:00:00Z",
  })
  const docs = await seed.card(todo, { title: "Write the docs", dueDate: "2030-06-15T12:00:00Z" })
  await seed.checklist(docs, "Pages", [
    ["Intro", true],
    ["API", false],
  ])
  await seed.card(done, { title: "Ship the beta", dueDate: "2020-03-01T12:00:00Z", isDueComplete: true })

  await page.goto(`/w/${workspaceId}/b/${boardId}`)

  await expect(page.getByRole("heading", { level: 1, name: "Roadmap" })).toBeVisible()
  await expect(page.getByRole("main").getByRole("region")).toHaveCount(2)
  await expect(page.getByRole("main").getByRole("region").first()).toHaveAccessibleName("To do , 2 cards")
  await expect(cards(page, "To do")).toHaveText([/Fix the login loop/, /Write the docs/])
  await expect(cards(page, "Done")).toHaveText([/Ship the beta/])

  const loop = cards(page, "To do").first()
  await expect(loop.getByRole("list", { name: "Labels" }).getByRole("listitem")).toHaveCount(2)
  await expect(loop.getByText("Bug")).toBeVisible()
  await expect(loop.getByRole("img", { name: "Sky" })).toBeVisible()
  await expect(loop.getByText("Due Mar 10, overdue")).toBeAttached()
  await expect(cards(page, "To do").nth(1).getByText("Checklist, 1 of 2 checked")).toBeAttached()
  await expect(cards(page, "To do").nth(1).getByText("Due Jun 15", { exact: true })).toBeAttached()
  await expect(cards(page, "Done").first().getByText("Due Mar 1, complete")).toBeAttached()
  await expect(page.getByRole("button", { name: "Add a list" })).toBeVisible()
  await expect(page.getByRole("note")).toHaveCount(0)
})

test("the member stack shows the board's members", async ({ page, context, clientIp }) => {
  const user = await signedInUser(page)
  const other = newUser()
  await seedAsNewUser(other, clientIp)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  await seed.boardMember(boardId, other.username, "Normal")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await page.getByRole("button", { name: "Board members, 2" }).click()

  const panel = page.getByRole("dialog", { name: "People" })
  await expect(panel.getByText(`@${user.username}`)).toBeVisible()
  await expect(panel.getByText(`@${other.username}`)).toBeVisible()
})

test("an observer sees the observer note and no add controls", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  await owner.list(boardId, "To do")
  await owner.boardMember(boardId, user.username, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)

  await expect(page.getByRole("note")).toContainText("Observers only read this board. Ask a board admin to make you a normal member.")
  await expect(list(page, "To do")).toBeVisible()
  await expect(page.getByRole("button", { name: /Add a/ })).toHaveCount(0)
})

test("a non-member on a public board reads it with its own note", async ({ page, clientIp }) => {
  await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Open source")
  const boardId = await owner.board(workspaceId, "Public roadmap", "Public")
  await owner.list(boardId, "Ideas")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)

  await expect(page.getByRole("note")).toContainText("Join this board to change it.")
  await expect(list(page, "Ideas")).toBeVisible()
  await expect(page.getByRole("button", { name: /Add a/ })).toHaveCount(0)
})

test("an unknown board shows the not-found message", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")

  await page.goto(`/w/${workspaceId}/b/${randomUUID()}`)

  await expect(page.getByRole("heading", { name: "This board doesn't exist, or you can't see it." })).toBeVisible()
  await expect(page.getByRole("button", { name: "Go to your boards" })).toHaveAttribute("href", "/")
})

test("the wrong workspace in the URL replaces to the board's own", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const homeId = await seed.workspace("Product")
  const otherId = await seed.workspace("Marketing")
  const boardId = await seed.board(homeId, "Roadmap")
  await page.goto(`/w/${homeId}`)

  await page.goto(`/w/${otherId}/b/${boardId}`)

  await expect(page).toHaveURL(`/w/${homeId}/b/${boardId}`)
  await expect(page.getByRole("heading", { level: 1, name: "Roadmap" })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(`/w/${homeId}`)
})

test("a members failure leaves the board up with an error in the header", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  await seed.list(boardId, "To do")
  await page.route(`**/api/v1/boards/${boardId}/members**`, async route => route.fulfill({
    status: 500,
    contentType: "application/json",
    body: JSON.stringify({
      success: false,
      message: "Boom",
      data: null,
      statusCode: 500,
      errors: [],
      traceId: "trace",
    }),
  }))

  await page.goto(`/w/${workspaceId}/b/${boardId}`)

  await expect(page.locator("main header").getByRole("alert")).toContainText("Couldn't load the members.")
  await expect(list(page, "To do")).toBeVisible()
  await expect(page.getByRole("button", { name: /Board members/ })).toHaveCount(0)
})

test("a 403 on a card write refetches the abilities, and Observer rules hide the add controls", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, "To do")
  const refusal = "Observers only read this board. Ask a board admin to make you a normal member."
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await list(page, "To do").getByRole("button", { name: "Add a card" }).click()
  await page.route(`**/api/v1/lists/${listId}/cards`, async route => route.fulfill(apiFailure(403, refusal, "readOnlyRole")))
  await page.route(`**/api/v1/boards/${boardId}/abilities`, async route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      success: true,
      message: "Abilities retrieved successfully",
      statusCode: 200,
      errors: null,
      data: {
        role: "Observer",
        rules: [
          {
            action: ["read"],
            subject: ["Board", "List", "Card", "BoardMember"],
          },
          {
            action: [
              "create",
              "update",
              "delete",
              "move",
              "archive",
            ],
            subject: ["List", "Card"],
            inverted: true,
            reason: refusal,
          },
        ],
      },
    }),
  }))
  const refetch = page.waitForResponse(response => response.url().endsWith(`/boards/${boardId}/abilities`))

  const title = page.getByRole("textbox", { name: "New card title for To do" })
  await title.fill("Fix login")
  await title.press("Enter")

  await refetch
  await expect(page.getByRole("button", { name: /Add a/ })).toHaveCount(0)
  await expect(page.getByRole("note")).toContainText(refusal)
})
