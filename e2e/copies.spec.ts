import type { BrowserContext, Page } from "@playwright/test"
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

function card(page: Page, title: string) {
  return page.locator("[data-slot=kanban-item]").filter({
    has: page.getByRole("button", { name: `Actions for ${title}`, exact: true }),
  })
}

async function board(page: Page, context: BrowserContext, clientIp: string) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const todo = await seed.list(boardId, "To do")
  const doing = await seed.list(boardId, "Doing")
  const cardId = await seed.card(todo, { title: "Fix login" })
  await seed.checklist(cardId, "Steps", [
    ["Reproduce", true],
    ["Patch", false],
  ])
  await seed.card(doing, { title: "Plan sprint" })
  await seed.card(doing, { title: "Ship it" })
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(cards(page, "Doing")).toHaveCount(2)
  return { workspaceId, boardId, cardId }
}

async function openCopyFromFace(page: Page, title: string) {
  await page.getByRole("button", { name: `Actions for ${title}` }).click()
  await page.getByRole("menuitem", { name: "Copy…" }).click()
  return page.getByRole("dialog", { name: `Copy ${title}` })
}

async function copied(page: Page) {
  return page.waitForResponse(response => response.request().method() === "POST" && response.url().endsWith("/copies"))
}

test("a copy lands in the chosen list and position with its checklist", async ({ page, context, clientIp }) => {
  await board(page, context, clientIp)

  const dialog = await openCopyFromFace(page, "Fix login")
  await expect(dialog.getByRole("textbox", { name: "Title" })).toHaveValue("Fix login copy")
  for (const part of ["Labels", "Checklists", "Attachments"])
    await expect(dialog.getByRole("checkbox", { name: part })).toBeChecked()
  await dialog.getByRole("combobox", { name: "List" }).click()
  await page.getByRole("option", { name: "Doing", exact: true }).click()
  await dialog.getByRole("combobox", { name: "Position" }).click()
  await page.getByRole("option", { name: "2", exact: true }).click()
  const reply = copied(page)
  await dialog.getByRole("button", { name: "Copy" }).click()
  expect((await reply).status()).toBe(201)

  await expect(dialog).toBeHidden()
  const expected = [/Plan sprint/, /Fix login copy/, /Ship it/]
  await expect(cards(page, "Doing")).toHaveText(expected)
  await expect(card(page, "Fix login copy").getByText("Checklist, 1 of 2 checked")).toBeAttached()
  await expect(cards(page, "To do")).toHaveText([/Fix login/])

  await page.reload()
  await expect(cards(page, "Doing")).toHaveText(expected)
  await expect(card(page, "Fix login copy").getByText("Checklist, 1 of 2 checked")).toBeAttached()
})

test("a copy from the card dialog without checklists lands right after the card with none", async ({ page, context, clientIp }) => {
  await board(page, context, clientIp)

  await page.getByRole("main").getByRole("button", { name: "Fix login", exact: true }).click()
  const detail = page.getByRole("dialog", { name: "Fix login" })
  await detail.getByRole("button", { name: "Copy…" }).click()
  const dialog = page.getByRole("dialog", { name: "Copy Fix login" })
  await dialog.getByRole("textbox", { name: "Title" }).fill("Fix signup")
  await dialog.getByRole("checkbox", { name: "Checklists" }).click()
  const reply = copied(page)
  await dialog.getByRole("button", { name: "Copy" }).click()
  const request = (await reply).request()
  expect(request.postDataJSON()).toMatchObject({
    title: "Fix signup",
    keep: ["labels", "attachments"],
  })

  await expect(dialog).toBeHidden()
  await expect(detail).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(detail).toBeHidden()
  await expect(cards(page, "To do")).toHaveText([/Fix login/, /Fix signup/])
  await expect(card(page, "Fix login").getByText(/^Checklist,/)).toBeAttached()
  await expect(card(page, "Fix signup").getByText(/^Checklist,/)).toHaveCount(0)
})

test("a limit refusal shows the API's message and keeps the dialog open", async ({ page, context, clientIp }) => {
  const { cardId } = await board(page, context, clientIp)
  const message = "The board has reached its limit of 5000 open cards."
  await page.route(`**/api/v1/cards/${cardId}/copies`, async route => route.fulfill(apiFailure(409, message, "limitReached")))

  const dialog = await openCopyFromFace(page, "Fix login")
  await dialog.getByRole("button", { name: "Copy" }).click()

  await expect(dialog.getByRole("alert")).toHaveText(message)
  await expect(dialog.getByRole("button", { name: "Copy" })).toBeEnabled()
  await expect(dialog).toBeVisible()
})

test("an unexpected failure says the card wasn't copied", async ({ page, context, clientIp }) => {
  const { cardId } = await board(page, context, clientIp)
  await page.route(`**/api/v1/cards/${cardId}/copies`, async route => route.fulfill(apiFailure(500, "Boom", "unexpected")))

  const dialog = await openCopyFromFace(page, "Fix login")
  await dialog.getByRole("button", { name: "Copy" }).click()

  await expect(dialog.getByRole("alert")).toHaveText("Couldn't copy the card.")
  await expect(dialog).toBeVisible()
})

test("an observer sees no Copy… on the face or in the card dialog", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  const cardId = await owner.card(listId, { title: "Fix login" })
  await owner.boardMember(boardId, user.username, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await page.getByRole("button", { name: "Actions for Fix login" }).click()
  await expect(page.getByRole("menuitem", { name: "Copy link" })).toBeVisible()
  await expect(page.getByRole("menuitem", { name: "Copy…" })).toHaveCount(0)
  await page.keyboard.press("Escape")

  await page.goto(`/w/${workspaceId}/b/${boardId}/c/${cardId}`)
  const detail = page.getByRole("dialog", { name: "Fix login" })
  await expect(detail.getByText("In the To do list")).toBeVisible()
  await expect(detail.getByRole("button", { name: "Copy…" })).toHaveCount(0)
})
