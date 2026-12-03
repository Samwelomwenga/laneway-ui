import type { BrowserContext, Page } from "@playwright/test"
import { seedAs, seedAsNewUser } from "./api"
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

async function boardWithList(page: Page, context: BrowserContext, clientIp: string, listName = "To do") {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, listName)
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await expect(list(page, listName)).toBeVisible()
  return { seed, workspaceId, boardId, listId }
}

test("cards added quickly keep the typed order through a reload", async ({ page, context, clientIp }) => {
  await boardWithList(page, context, clientIp)

  await list(page, "To do").getByRole("button", { name: "Add a card" }).click()
  const title = page.getByRole("textbox", { name: "New card title for To do" })
  for (const name of ["First", "Second", "Third"]) {
    await title.fill(name)
    await title.press("Enter")
  }

  await expect(title).toBeFocused()
  await expect(title).toHaveValue("")
  await expect(cards(page, "To do")).toHaveText([/First/, /Second/, /Third/])
  await page.reload()
  await expect(cards(page, "To do")).toHaveText([/First/, /Second/, /Third/])
})

test("a new list takes cards once its reply lands", async ({ page, context, clientIp }) => {
  await boardWithList(page, context, clientIp)

  await page.getByRole("button", { name: "Add a list" }).click()
  await page.getByRole("textbox", { name: "New list name" }).fill("Doing")
  await page.getByRole("button", { name: "Add list" }).click()
  await page.getByRole("textbox", { name: "New list name" }).press("Escape")

  await list(page, "Doing").getByRole("button", { name: "Add a card" }).click()
  const title = page.getByRole("textbox", { name: "New card title for Doing" })
  await title.fill("Plan the sprint")
  await title.press("Enter")

  await expect(cards(page, "Doing")).toHaveText([/Plan the sprint/])
  await page.reload()
  await expect(page.getByRole("main").getByRole("region")).toHaveCount(2)
  await expect(cards(page, "Doing")).toHaveText([/Plan the sprint/])
})

test("a list renames, and a card and a list archive", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const todo = await seed.list(boardId, "To do")
  await seed.list(boardId, "Later")
  await seed.card(todo, { title: "Fix the login loop" })
  await seed.card(todo, { title: "Write the docs" })
  await page.goto(`/w/${workspaceId}/b/${boardId}`)

  await page.getByRole("button", { name: "Actions for list To do" }).click()
  await page.getByRole("menuitem", { name: "Rename list" }).click()
  const name = page.getByRole("textbox", { name: "New name for To do" })
  await name.fill("Doing")
  await name.press("Enter")
  await expect(list(page, "Doing")).toBeVisible()

  await cards(page, "Doing").first().hover()
  await page.getByRole("button", { name: "Actions for Fix the login loop" }).click()
  await page.getByRole("menuitem", { name: "Archive" }).click()
  await expect(cards(page, "Doing")).toHaveText([/Write the docs/])
  await expect(page.getByRole("button", { name: "Actions for Write the docs" })).toBeFocused()

  await page.getByRole("button", { name: "Actions for list Later" }).click()
  await page.getByRole("menuitem", { name: "Archive list" }).click()
  await expect(page.getByRole("main").getByRole("region")).toHaveCount(1)
  await expect(page.getByRole("button", { name: "Add a list" })).toBeFocused()

  await page.reload()
  await expect(page.getByRole("main").getByRole("region")).toHaveCount(1)
  await expect(cards(page, "Doing")).toHaveText([/Write the docs/])
})

test("a blank title shows the message and sends nothing", async ({ page, context, clientIp }) => {
  const { listId } = await boardWithList(page, context, clientIp)
  const creates: string[] = []
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().includes(`/lists/${listId}/cards`))
      creates.push(request.url())
  })

  await list(page, "To do").getByRole("button", { name: "Add a card" }).click()
  const title = page.getByRole("textbox", { name: "New card title for To do" })
  await title.fill("   ")
  await page.getByRole("button", { name: "Add card" }).click()

  await expect(page.getByText("Enter a title.")).toBeVisible()
  await expect(title).toHaveAttribute("aria-invalid", "true")
  await expect(cards(page, "To do")).toHaveCount(0)
  expect(creates).toEqual([])
})

function apiFailure(status: number, message: string, code: string) {
  return {
    status,
    contentType: "application/json",
    body: JSON.stringify({
      success: false,
      message,
      data: null,
      statusCode: status,
      errors: [
        { field: null, code, message },
      ],
      traceId: "trace",
    }),
  }
}

test("a failed card create drops the card and says so", async ({ page, context, clientIp }) => {
  const { listId } = await boardWithList(page, context, clientIp)
  await page.route(`**/api/v1/lists/${listId}/cards`, async route => route.fulfill(apiFailure(500, "Boom", "unexpected")))

  await list(page, "To do").getByRole("button", { name: "Add a card" }).click()
  const title = page.getByRole("textbox", { name: "New card title for To do" })
  await title.fill("Fix login")
  await title.press("Enter")

  await expect(page.getByText("Couldn't add Fix login.")).toBeVisible()
  await expect(cards(page, "To do")).toHaveCount(0)
})

test("a refused write drops a demoted member to the read-only board", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  const { userId } = await owner.boardMember(boardId, user.username, "Normal")
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  await list(page, "To do").getByRole("button", { name: "Add a card" }).click()
  await owner.boardRole(boardId, userId, "Observer")
  const refusal = "Observers only read this board. Ask a board admin to make you a normal member."
  await page.route(`**/api/v1/lists/${listId}/cards`, async route => route.fulfill(apiFailure(403, refusal, "readOnlyRole")))

  const title = page.getByRole("textbox", { name: "New card title for To do" })
  await title.fill("Fix login")
  await title.press("Enter")

  await expect(page.getByText(refusal)).toBeVisible()
  await expect(page.getByRole("note")).toContainText("You're an observer.")
  await expect(page.getByRole("button", { name: /Add a/ })).toHaveCount(0)
  await expect(cards(page, "To do")).toHaveCount(0)
})

test("an observer sees no add controls", async ({ page, clientIp }) => {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  await owner.card(listId, { title: "Fix login" })
  await owner.boardMember(boardId, user.username, "Observer")

  await page.goto(`/w/${workspaceId}/b/${boardId}`)

  await expect(list(page, "To do")).toBeVisible()
  await expect(page.getByRole("button", { name: /Add a/ })).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Actions for list To do" })).toHaveCount(0)
  await page.getByRole("button", { name: "Actions for Fix login" }).click()
  await expect(page.getByRole("menuitem", { name: "Archive" })).toHaveCount(0)
})
