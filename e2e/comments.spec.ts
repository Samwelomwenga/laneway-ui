import type { BrowserContext, Page } from "@playwright/test"
import { apiFailure, seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

async function boardWithCard(page: Page, context: BrowserContext, clientIp: string) {
  const user = await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, "To do")
  const cardId = await seed.card(listId, { title: "Fix login" })
  return {
    user,
    seed,
    boardId,
    cardId,
    boardUrl: `/w/${workspaceId}/b/${boardId}`,
    cardUrl: `/w/${workspaceId}/b/${boardId}/c/${cardId}`,
  }
}

async function cardOnSomeoneElsesBoard(page: Page, clientIp: string, role: "Admin" | "Normal" | "Observer") {
  const user = await signedInUser(page)
  const owner = await seedAsNewUser(newUser(), clientIp)
  const workspaceId = await owner.workspace("Partner")
  const boardId = await owner.board(workspaceId, "Shared board", "Private")
  const listId = await owner.list(boardId, "To do")
  const cardId = await owner.card(listId, { title: "Fix login" })
  await owner.boardMember(boardId, user.username, role)
  return { owner, cardId, cardUrl: `/w/${workspaceId}/b/${boardId}/c/${cardId}` }
}

function cardDialog(page: Page) {
  return page.getByRole("dialog", { name: "Fix login" })
}

function composer(page: Page) {
  return cardDialog(page).getByRole("textbox", { name: "Comment" })
}

function comment(page: Page, text: string) {
  return cardDialog(page)
    .getByRole("list", { name: "Comments" })
    .getByRole("listitem")
    .filter({
      has: page.getByText(text, { exact: true }),
    })
}

async function post(page: Page, text: string) {
  await composer(page).fill(text)
  await cardDialog(page).getByRole("button", { name: "Send" }).click()
}

function toast(page: Page, text: string) {
  return page.locator("[data-slot=toast]").filter({ hasText: text })
}

function deniedCommentAbilities(reason: string) {
  return {
    contentType: "application/json",
    body: JSON.stringify({
      success: true,
      message: "Abilities retrieved successfully",
      statusCode: 200,
      errors: null,
      data: {
        role: "Normal",
        rules: [
          {
            action: ["read"],
            subject: [
              "Board",
              "List",
              "Card",
              "Comment",
              "Activity",
              "BoardMember",
            ],
          },
          {
            action: ["create"],
            subject: ["Comment"],
            inverted: true,
            reason,
          },
        ],
      },
    }),
  }
}

test("a comment posts at once, survives a reload, and counts on the card face", async ({ page, context, clientIp }) => {
  const { boardUrl, cardUrl } = await boardWithCard(page, context, clientIp)
  await page.goto(cardUrl)

  await post(page, "Repro steps are in the doc.")
  await expect(comment(page, "Repro steps are in the doc.")).toBeVisible()
  await expect(composer(page)).toHaveValue("")
  await expect(composer(page)).toBeFocused()

  await page.reload()
  await expect(comment(page, "Repro steps are in the doc.")).toBeVisible()

  await page.goto(boardUrl)
  await expect(page.locator("[data-slot=kanban-item]", { hasText: "Fix login" }).getByText("1 comment")).toBeAttached()
})

test("the author edits a comment, then deletes it through the inline confirm", async ({ page, context, clientIp }) => {
  const { seed, cardId, cardUrl } = await boardWithCard(page, context, clientIp)
  await seed.comment(cardId, "First draft")
  await page.goto(cardUrl)

  await comment(page, "First draft").getByRole("button", { name: "Edit" }).click()
  const editor = cardDialog(page).getByRole("textbox", { name: "Edit comment" })
  await editor.fill("Second draft")
  await cardDialog(page).getByRole("button", { name: "Save" }).click()
  await expect(comment(page, "Second draft")).toContainText("(edited)")

  await comment(page, "Second draft").getByRole("button", { name: "Delete" }).click()
  const confirm = cardDialog(page).getByRole("group", { name: "Delete this comment?" })
  await confirm.getByRole("button", { name: "Delete" }).click()
  await expect(comment(page, "Second draft")).toHaveCount(0)
  await page.reload()
  await expect(cardDialog(page).getByText("No comments yet.")).toBeVisible()
})

test("a failed post drops the pending comment and puts the text back", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await boardWithCard(page, context, clientIp)
  await page.goto(cardUrl)
  await page.route(`**/api/v1/cards/${cardId}/comments`, async route => route.fulfill(apiFailure(500, "Something broke.", "unexpected")))

  await post(page, "This one fails")

  await expect(toast(page, "Couldn't post your comment.")).toBeVisible()
  await expect(composer(page)).toHaveValue("This one fails")
  await expect(comment(page, "This one fails")).toHaveCount(0)
})

test("an archived 409 on post toasts the API's message and leaves the composer empty", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await boardWithCard(page, context, clientIp)
  await page.goto(cardUrl)
  const archived = "This board is archived. Restore it to change it."
  await page.route(`**/api/v1/cards/${cardId}/comments`, async route => route.fulfill(apiFailure(409, archived, "archived")))

  await post(page, "Too late")

  await expect(toast(page, archived)).toBeVisible()
  await expect(composer(page)).toHaveValue("")
  await expect(comment(page, "Too late")).toHaveCount(0)
})

test("a 409 without the archived code puts the text back", async ({ page, context, clientIp }) => {
  const { cardId, cardUrl } = await boardWithCard(page, context, clientIp)
  await page.goto(cardUrl)
  await page.route(`**/api/v1/cards/${cardId}/comments`, async route => route.fulfill(apiFailure(409, "The resource already exists", "duplicate")))

  await post(page, "Try again")

  await expect(toast(page, "Couldn't post your comment.")).toBeVisible()
  await expect(composer(page)).toHaveValue("Try again")
  await expect(comment(page, "Try again")).toHaveCount(0)
})

test("a refused post shows the API's reason, and refetched abilities swap the composer for it", async ({ page, context, clientIp }) => {
  const { boardId, cardId, cardUrl } = await boardWithCard(page, context, clientIp)
  const refusal = "Comments are turned off on this board. A board admin can turn them on."
  await page.goto(cardUrl)
  await expect(composer(page)).toBeVisible()
  await page.route(`**/api/v1/cards/${cardId}/comments`, async route => route.fulfill(apiFailure(403, refusal, "commentingDisabled")))
  await page.route(`**/api/v1/boards/${boardId}/abilities`, async route => route.fulfill(deniedCommentAbilities(refusal)))
  const refetch = page.waitForResponse(response => response.url().endsWith(`/boards/${boardId}/abilities`))

  await post(page, "Can I still post?")

  await refetch
  await expect(toast(page, refusal)).toBeVisible()
  await expect(composer(page)).toHaveCount(0)
  await expect(cardDialog(page).getByRole("region", { name: "Conversation" }).getByText(refusal)).toBeVisible()
})

test("an observer on a board where members comment sees the reason and no composer", async ({ page, clientIp }) => {
  const { cardUrl } = await cardOnSomeoneElsesBoard(page, clientIp, "Observer")
  await page.goto(cardUrl)

  const conversation = cardDialog(page).getByRole("region", { name: "Conversation" })
  await expect(conversation.getByText("No comments yet.")).toBeVisible()
  await expect(conversation.getByText("Observers only read this board. Ask a board admin to make you a normal member.")).toBeVisible()
  await expect(composer(page)).toHaveCount(0)
})

test("an admin may delete but not edit someone else's comment", async ({ page, clientIp }) => {
  const { owner, cardId, cardUrl } = await cardOnSomeoneElsesBoard(page, clientIp, "Admin")
  await owner.comment(cardId, "The owner's note")
  await page.goto(cardUrl)

  await expect(comment(page, "The owner's note").getByRole("button", { name: "Delete" })).toBeVisible()
  await expect(comment(page, "The owner's note").getByRole("button", { name: "Edit" })).toHaveCount(0)
})

test("a normal member may neither edit nor delete someone else's comment", async ({ page, clientIp }) => {
  const { owner, cardId, cardUrl } = await cardOnSomeoneElsesBoard(page, clientIp, "Normal")
  await owner.comment(cardId, "The owner's note")
  await page.goto(cardUrl)

  await expect(comment(page, "The owner's note")).toBeVisible()
  await expect(comment(page, "The owner's note").getByRole("button")).toHaveCount(0)
})
