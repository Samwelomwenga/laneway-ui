import type { Page } from "@playwright/test"
import { apiFailure, seedAs } from "./api"
import { signedInUser } from "./auth"
import { expect, test } from "./fixtures"

function panel(page: Page) {
  return page.getByRole("dialog", { name: "Activity" })
}

async function openActivity(page: Page) {
  await page.getByRole("button", { name: "Board menu" }).click()
  await page.getByRole("button", { name: "Activity" }).click()
}

test("board activity reads newest first, Load more adds the rest, and Comments shows each under its card", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  const listId = await seed.list(boardId, "To do")
  const login = await seed.card(listId, { title: "Fix login" })
  const signup = await seed.card(listId, { title: "Fix signup" })
  for (let number = 1; number <= 23; number++) {
    await seed.comment(number % 2 === 0
      ? signup
      : login, `Note ${number}`)
  }
  await page.goto(`/w/${workspaceId}/b/${boardId}`)

  await openActivity(page)
  const all = panel(page).getByRole("list", { name: "Board activity" }).getByRole("listitem")
  await expect(all).toHaveCount(20)
  await expect(all.first()).toContainText("Note 23")
  await panel(page).getByRole("button", { name: "Load more" }).click()
  await expect(all.last()).toContainText("created this board")
  await expect(panel(page).getByRole("button", { name: "Load more" })).toBeHidden()

  await panel(page).getByRole("tab", { name: "Comments" }).click()
  const comments = panel(page).getByRole("list", { name: "Board comments" }).getByRole("listitem")
  await expect(comments).toHaveCount(20)
  await expect(comments.first()).toContainText("On Fix login")
  await expect(comments.first()).toContainText("Note 23")
  await expect(comments.nth(1)).toContainText("On Fix signup")
  await panel(page).getByRole("button", { name: "Load more" }).click()
  await expect(comments).toHaveCount(23)
  await expect(comments.filter({ hasText: "added" })).toHaveCount(0)
})

test("a failed board activity read shows an inline error, and Retry loads it", async ({ page, context, clientIp }) => {
  await signedInUser(page)
  const seed = await seedAs(context, clientIp)
  const workspaceId = await seed.workspace("Product")
  const boardId = await seed.board(workspaceId, "Roadmap")
  await page.goto(`/w/${workspaceId}/b/${boardId}`)
  let failing = true
  await page.route("**/api/v1/activity?**", async route => failing
    ? route.fulfill(apiFailure(500, "Something broke.", "unexpected"))
    : route.continue())

  await openActivity(page)
  await expect(panel(page).getByRole("alert")).toContainText("Couldn't load the activity.")
  failing = false
  await panel(page).getByRole("button", { name: "Retry" }).click()
  await expect(panel(page).getByRole("listitem").first()).toContainText("created this board")
})
