import type { BrowserContext, Page } from "@playwright/test"
import { apiFailure, seedAs, seedAsNewUser } from "./api"
import { newUser, signedInUser } from "./auth"
import { expect, test } from "./fixtures"

async function cardWithComments(page: Page, context: BrowserContext, clientIp: string, count: number) {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, "To do")
  const cardId = await seed.card(listId, { title: "Fix login" })
  for (let number = 1; number <= count; number++)
    await seed.comment(cardId, `Comment ${number}`)
  return {
    seed,
    boardId,
    cardId,
    cardUrl: `/w/${workspaceId}/b/${boardId}/c/${cardId}`,
  }
}

function cardDialog(page: Page) {
  return page.getByRole("dialog", { name: "Fix login" })
}

function comments(page: Page) {
  return cardDialog(page).getByRole("list", { name: "Comments" }).getByRole("listitem")
}

function comment(page: Page, text: string) {
  return comments(page).filter({
    has: page.getByText(text, { exact: true }),
  })
}

function conversationViewport(page: Page) {
  return cardDialog(page)
    .getByRole("region", { name: "Conversation" })
    .locator("[data-slot=scroll-area-viewport]")
}

async function loseAndRegainFocus(page: Page) {
  await page.evaluate(() => {
    for (const state of ["hidden", "visible"]) {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => state,
      })
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }))
    }
  })
}

test("comments read oldest first from the newest, and Show earlier keeps the reader's place", async ({ page, context, clientIp }) => {
  const { cardUrl } = await cardWithComments(page, context, clientIp, 25)

  await page.goto(cardUrl)

  await expect(comments(page)).toHaveCount(20)
  await expect(comments(page).first()).toContainText("Comment 6")
  await expect(comments(page).last()).toContainText("Comment 25")
  await expect(comment(page, "Comment 25")).toBeInViewport()

  const showEarlier = cardDialog(page).getByRole("button", { name: "Show earlier" })
  await showEarlier.scrollIntoViewIfNeeded()
  const before = await comment(page, "Comment 6").boundingBox()
  await showEarlier.click()

  await expect(comments(page)).toHaveCount(25)
  await expect(comments(page).first()).toContainText("Comment 1")
  await expect(showEarlier).toBeHidden()
  const after = await comment(page, "Comment 6").boundingBox()
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(2)
})

test("a comment another member posts shows up after the page regains focus", async ({ page, context, clientIp }) => {
  const { seed, boardId, cardId, cardUrl } = await cardWithComments(page, context, clientIp, 1)
  const other = newUser()
  const otherSeed = await seedAsNewUser(other, clientIp)
  await seed.boardMember(boardId, other.username, "Normal")

  await page.goto(cardUrl)
  await expect(comment(page, "Comment 1")).toBeVisible()
  await otherSeed.comment(cardId, "From the second member")
  await loseAndRegainFocus(page)

  await expect(comment(page, "From the second member")).toBeVisible()
  await expect(comment(page, "From the second member")).toContainText(`${other.firstName} ${other.lastName}`)
  await expect(comments(page).last()).toContainText("From the second member")
})

test("a comment arriving while the reader is scrolled up leaves the scroll alone", async ({ page, context, clientIp }) => {
  const { seed, cardId, cardUrl } = await cardWithComments(page, context, clientIp, 25)

  await page.goto(cardUrl)
  await expect(comment(page, "Comment 25")).toBeInViewport()
  await conversationViewport(page).evaluate((node) => {
    node.scrollTop = node.scrollHeight / 2
  })
  await expect(comment(page, "Comment 25")).not.toBeInViewport()
  await expect(comment(page, "Comment 16")).toBeInViewport()
  const before = await comment(page, "Comment 16").boundingBox()

  await seed.comment(cardId, "Late arrival")
  await loseAndRegainFocus(page)

  await expect(comment(page, "Late arrival")).toBeAttached()
  await expect(comments(page).first()).toContainText("Comment 7")
  const after = await comment(page, "Comment 16").boundingBox()
  expect(Math.abs((after?.y ?? 0) - (before?.y ?? 0))).toBeLessThan(2)
  await expect(comment(page, "Late arrival")).not.toBeInViewport()
})

test("a failed read shows an inline error, and Retry loads the comments", async ({ page, context, clientIp }) => {
  const { cardUrl } = await cardWithComments(page, context, clientIp, 1)
  let failing = true
  await page.route(url => url.pathname === "/api/v1/activity", async route => failing && route.request().method() === "GET"
    ? route.fulfill(apiFailure(500, "Boom", "unexpected"))
    : route.fallback())

  await page.goto(cardUrl)

  const alert = cardDialog(page).getByRole("region", { name: "Conversation" }).getByRole("alert")
  await expect(alert).toContainText("Couldn't load the conversation.")
  await expect(cardDialog(page).getByRole("textbox", { name: "Card title" })).toBeVisible()
  failing = false
  await alert.getByRole("button", { name: "Retry" }).click()

  await expect(comment(page, "Comment 1")).toBeVisible()
  await expect(alert).toBeHidden()
})

test("on a phone the whole dialog scrolls as one page", async ({ page, context, clientIp }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const { cardUrl } = await cardWithComments(page, context, clientIp, 8)

  await page.goto(cardUrl)

  await expect(comments(page)).toHaveCount(8)
  await expect(cardDialog(page).getByRole("textbox", { name: "Card title" })).toBeInViewport()
  const scrolls = await cardDialog(page).evaluate((dialog) => {
    const scrollsOnItsOwn = (node: Element) => node.scrollHeight > node.clientHeight + 1
    return {
      dialog: scrollsOnItsOwn(dialog),
      columns: [
        ...dialog.querySelectorAll("[data-slot=scroll-area-viewport]"),
      ].filter(scrollsOnItsOwn).length,
    }
  })
  expect(scrolls).toEqual({ dialog: true, columns: 0 })
  await comment(page, "Comment 8").scrollIntoViewIfNeeded()
  await expect(comment(page, "Comment 8")).toBeInViewport()
})
